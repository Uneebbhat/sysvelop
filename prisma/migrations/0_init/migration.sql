-- Baseline (task.md, Task 0): the schema as it was before Prisma took over, dumped with
-- pg_dump so the check constraints Prisma cannot model are kept. Already applied on
-- existing databases: mark it with `prisma migrate resolve --applied 0_init`, never run it there.

CREATE TABLE public.account (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "providerId" text NOT NULL,
    "userId" text NOT NULL,
    "accessToken" text,
    "refreshToken" text,
    "idToken" text,
    "accessTokenExpiresAt" timestamp with time zone,
    "refreshTokenExpiresAt" timestamp with time zone,
    scope text,
    password text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);

CREATE TABLE public.case_studies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    published boolean DEFAULT false NOT NULL,
    "position" integer NOT NULL,
    version integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    data jsonb NOT NULL,
    image bytea,
    image_id uuid,
    image_width integer,
    image_height integer,
    CONSTRAINT case_studies_check CHECK ((num_nulls(image, image_id, image_width, image_height) = ANY (ARRAY[0, 4]))),
    CONSTRAINT case_studies_data_check CHECK ((jsonb_typeof(data) = 'object'::text)),
    CONSTRAINT case_studies_image_check CHECK ((octet_length(image) <= 716800))
);

CREATE SEQUENCE public.case_studies_position_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.case_studies_position_seq OWNED BY public.case_studies."position";

CREATE TABLE public.content_seeds (
    key text NOT NULL,
    applied_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.enquiries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    company text DEFAULT ''::text NOT NULL,
    need text NOT NULL,
    message text NOT NULL,
    status text DEFAULT 'new'::text NOT NULL,
    CONSTRAINT enquiries_company_check CHECK ((char_length(company) <= 120)),
    CONSTRAINT enquiries_email_check CHECK (((char_length(email) >= 3) AND (char_length(email) <= 254))),
    CONSTRAINT enquiries_message_check CHECK (((char_length(message) >= 1) AND (char_length(message) <= 4000))),
    CONSTRAINT enquiries_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 100))),
    CONSTRAINT enquiries_status_check CHECK ((status = ANY (ARRAY['new'::text, 'contacted'::text, 'closed'::text])))
);

CREATE TABLE public.rate_limit_hits (
    key text NOT NULL,
    hit_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.services (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    published boolean DEFAULT false NOT NULL,
    "position" integer NOT NULL,
    version integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    data jsonb NOT NULL,
    CONSTRAINT services_data_check CHECK ((jsonb_typeof(data) = 'object'::text)),
    CONSTRAINT services_slug_check CHECK (((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND (char_length(slug) <= 60)))
);

CREATE SEQUENCE public.services_position_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.services_position_seq OWNED BY public.services."position";

CREATE TABLE public.session (
    id text NOT NULL,
    "expiresAt" timestamp with time zone NOT NULL,
    token text NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "ipAddress" text,
    "userAgent" text,
    "userId" text NOT NULL
);

CREATE TABLE public.testimonial_link (
    id boolean DEFAULT true NOT NULL,
    token text NOT NULL,
    CONSTRAINT testimonial_link_id_check CHECK (id)
);

CREATE TABLE public.testimonials (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    source text NOT NULL,
    name text NOT NULL,
    role text DEFAULT ''::text NOT NULL,
    company text DEFAULT ''::text NOT NULL,
    quote text NOT NULL,
    published boolean DEFAULT false NOT NULL,
    CONSTRAINT testimonials_source_check CHECK ((source = ANY (ARRAY['client'::text, 'manual'::text])))
);

CREATE TABLE public."user" (
    id text NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    "emailVerified" boolean NOT NULL,
    image text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.verification (
    id text NOT NULL,
    identifier text NOT NULL,
    value text NOT NULL,
    "expiresAt" timestamp with time zone NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

ALTER TABLE ONLY public.case_studies ALTER COLUMN "position" SET DEFAULT nextval('public.case_studies_position_seq'::regclass);

ALTER TABLE ONLY public.services ALTER COLUMN "position" SET DEFAULT nextval('public.services_position_seq'::regclass);

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.case_studies
    ADD CONSTRAINT case_studies_image_id_key UNIQUE (image_id);

ALTER TABLE ONLY public.case_studies
    ADD CONSTRAINT case_studies_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.content_seeds
    ADD CONSTRAINT content_seeds_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.enquiries
    ADD CONSTRAINT enquiries_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_slug_key UNIQUE (slug);

ALTER TABLE ONLY public.session
    ADD CONSTRAINT session_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.session
    ADD CONSTRAINT session_token_key UNIQUE (token);

ALTER TABLE ONLY public.testimonial_link
    ADD CONSTRAINT testimonial_link_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.testimonials
    ADD CONSTRAINT testimonials_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public."user"
    ADD CONSTRAINT user_email_key UNIQUE (email);

ALTER TABLE ONLY public."user"
    ADD CONSTRAINT user_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.verification
    ADD CONSTRAINT verification_pkey PRIMARY KEY (id);

CREATE INDEX "account_userId_idx" ON public.account USING btree ("userId");

CREATE INDEX enquiries_created_at_idx ON public.enquiries USING btree (created_at DESC);

CREATE INDEX rate_limit_hits_key_idx ON public.rate_limit_hits USING btree (key, hit_at);

CREATE INDEX "session_userId_idx" ON public.session USING btree ("userId");

CREATE INDEX verification_identifier_idx ON public.verification USING btree (identifier);

ALTER TABLE ONLY public.account
    ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.session
    ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."user"(id) ON DELETE CASCADE;

