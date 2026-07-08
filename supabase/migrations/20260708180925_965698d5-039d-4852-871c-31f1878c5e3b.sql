
-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  phone TEXT,
  whatsapp TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Plans (public read)
CREATE TABLE public.plans (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,   -- 'shared' | 'cloud' | 'vps'
  name TEXT NOT NULL,
  tagline TEXT,
  price_inr INTEGER NOT NULL,
  specs JSONB NOT NULL DEFAULT '{}'::jsonb,
  features TEXT[] NOT NULL DEFAULT '{}',
  popular BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0
);
GRANT SELECT ON public.plans TO anon, authenticated;
GRANT ALL ON public.plans TO service_role;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "plans public read" ON public.plans FOR SELECT TO anon, authenticated USING (true);

-- Orders
CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  plan_id TEXT NOT NULL REFERENCES public.plans(id),
  status TEXT NOT NULL DEFAULT 'provisioning',  -- provisioning | active | suspended
  amount_inr INTEGER NOT NULL,
  billing JSONB NOT NULL DEFAULT '{}'::jsonb,
  domain TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  activated_at TIMESTAMPTZ
);
GRANT SELECT, INSERT, UPDATE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own orders select" ON public.orders FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own orders insert" ON public.orders FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Credentials
CREATE TABLE public.credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  login_url TEXT NOT NULL,
  username TEXT NOT NULL,
  password TEXT NOT NULL,
  server_ip TEXT,
  nameservers TEXT[] NOT NULL DEFAULT '{}',
  control_panel TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.credentials TO authenticated;
GRANT ALL ON public.credentials TO service_role;
ALTER TABLE public.credentials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own creds select" ON public.credentials FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own creds insert" ON public.credentials FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Seed plans
INSERT INTO public.plans (id, category, name, tagline, price_inr, specs, features, popular, sort_order) VALUES
-- Shared cPanel
('shared-silver', 'shared', 'Silver cPanel', 'Personal blog / portfolio', 49,
 '{"websites":1,"storage_gb":2,"bandwidth":"50GB","panel":"cPanel"}',
 ARRAY['1 Website','2GB SSD Storage','50GB Bandwidth','Free Lifetime SSL','Unlimited Emails','Unlimited Databases','Softaculous 400+ Apps','1-Click WordPress','DDoS Protection','99.9% Uptime'],
 false, 10),
('shared-gold', 'shared', 'Gold cPanel', 'Small business sites', 79,
 '{"websites":2,"storage_gb":5,"bandwidth":"100GB","panel":"cPanel"}',
 ARRAY['2 Websites','5GB SSD Storage','100GB Bandwidth','Free Lifetime SSL','Unlimited Emails','Unlimited Databases','Softaculous 400+ Apps','1-Click WordPress','DDoS Protection','Priority Support'],
 true, 20),
('shared-diamond', 'shared', 'Diamond cPanel', 'Multi-site agencies', 119,
 '{"websites":5,"storage_gb":10,"bandwidth":"200GB","panel":"cPanel"}',
 ARRAY['5 Websites','10GB SSD Storage','200GB Bandwidth','Free Lifetime SSL','Unlimited Emails','Malware Scanner','Softaculous 400+ Apps','1-Click WordPress','DDoS Protection','Priority Support'],
 false, 30),
('shared-limitless', 'shared', 'Limitless cPanel', 'Freelancers with many clients', 149,
 '{"websites":"Unlimited","storage_gb":20,"bandwidth":"300GB","panel":"cPanel"}',
 ARRAY['Unlimited Websites','20GB SSD Storage','300GB Bandwidth','Free Lifetime SSL','Malware Scanner','Imunify360 Security','Softaculous 400+ Apps','1-Click WordPress','DDoS Protection','Priority Support'],
 false, 40),
-- Cloud NVMe
('cloud-nimbus', 'cloud', 'Nimbus Cloud', 'Single high-performance site', 149,
 '{"websites":1,"storage_gb":10,"bandwidth":"Unmetered","panel":"cPanel + LiteSpeed"}',
 ARRAY['1 Website','10GB NVMe SSD','Unmetered Bandwidth','Free Lifetime SSL','Daily Backups','LiteSpeed Web Server','Imunify360 Security','Cloudflare Integration','99.99% Uptime','Free Migration'],
 false, 50),
('cloud-storm', 'cloud', 'Storm Cloud', 'Growing brands, multiple sites', 399,
 '{"websites":5,"storage_gb":25,"bandwidth":"Unmetered","panel":"cPanel + LiteSpeed"}',
 ARRAY['5 Websites','25GB NVMe SSD','Unmetered Bandwidth','Free Lifetime SSL','Daily Backups','LiteSpeed Web Server','Imunify360 Security','Cloudflare Integration','99.99% Uptime','24/7 Priority Support'],
 true, 60),
('cloud-titan', 'cloud', 'Titan Cloud', 'Unlimited sites, agency-grade', 699,
 '{"websites":"Unlimited","storage_gb":100,"bandwidth":"Unmetered","panel":"cPanel + LiteSpeed"}',
 ARRAY['Unlimited Websites','100GB NVMe SSD','Unmetered Bandwidth','Free Lifetime SSL','Daily Backups','Staging Environment','LiteSpeed + LSCache','Imunify360 Security','99.99% Uptime','Dedicated Priority Support'],
 false, 70),
-- VPS
('vps-2c', 'vps', 'NVMe VPS 2C', 'Starter cloud VPS', 499,
 '{"vcpu":2,"ram_gb":4,"storage_gb":60,"bandwidth_tb":3,"location":"IN / SG / DE"}',
 ARRAY['2 vCPU','4 GB DDR4 RAM','60 GB NVMe SSD','3 TB Bandwidth','Full root / SSH','1 Gbps Port','KVM Virtualization','DDoS Protection','60-Second Deploy'],
 false, 80),
('vps-4c', 'vps', 'NVMe VPS 4C', 'Growing production workloads', 899,
 '{"vcpu":4,"ram_gb":8,"storage_gb":120,"bandwidth_tb":5,"location":"IN / SG / DE"}',
 ARRAY['4 vCPU','8 GB DDR4 RAM','120 GB NVMe SSD','5 TB Bandwidth','Full root / SSH','1 Gbps Port','KVM Virtualization','DDoS Protection','Snapshot Backups'],
 false, 90),
('vps-6c', 'vps', 'NVMe VPS 6C', 'High-RAM apps / game servers', 1500,
 '{"vcpu":6,"ram_gb":32,"storage_gb":500,"bandwidth_tb":8,"location":"IN / SG / DE"}',
 ARRAY['6 vCPU','32 GB DDR4 RAM','500 GB NVMe SSD','8 TB Bandwidth','Full root / SSH','1 Gbps Port','KVM Virtualization','DDoS Protection','Snapshot Backups'],
 true, 100),
('vps-12c', 'vps', 'NVMe VPS 12C', 'Enterprise / cluster workloads', 2000,
 '{"vcpu":12,"ram_gb":64,"storage_gb":1000,"bandwidth_tb":12,"location":"IN / SG / DE"}',
 ARRAY['12 vCPU','64 GB DDR4 RAM','1 TB NVMe SSD','12 TB Bandwidth','Full root / SSH','1 Gbps Port','KVM Virtualization','DDoS Protection','Priority Support'],
 false, 110);
