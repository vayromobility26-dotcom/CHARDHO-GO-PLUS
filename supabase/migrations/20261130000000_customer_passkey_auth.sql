-- CHARDHO GO+ — Customer Passkey Authentication Migration
--
-- Adds mobile number storage and verification status to the customer profiles table
-- used by the new biometric/passkey authentication system.
--
-- IMPORTANT: Mobile number ownership is NOT verified by SMS/WhatsApp OTP in this model.
-- mobile_verified records whether the customer has confirmed ownership through a trusted
-- channel (email confirmation does NOT verify the mobile number). It defaults to false.
-- Passkey authentication proves possession of an enrolled credential, not phone ownership.

-- Store the customer's Indian mobile number on the profile.
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS mobile_number text;

-- Track whether the mobile number has been independently verified.
-- Defaults to false because no SMS/WhatsApp OTP is sent in this authentication model.
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS mobile_verified boolean NOT NULL DEFAULT false;

-- Index for the mobile-binding lookup performed after passkey sign-in.
CREATE INDEX IF NOT EXISTS idx_profiles_mobile_number
ON public.profiles (mobile_number);

-- RLS: customers can read and update only their own profile row.
-- Name is intentionally distinct from any existing policy to avoid conflicts.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND policyname = 'customer_own_profile_passkey_auth'
  ) THEN
    CREATE POLICY customer_own_profile_passkey_auth
    ON public.profiles
    FOR ALL
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);
  END IF;
END $$;

-- Comment documenting the security boundary for future maintainers.
COMMENT ON COLUMN public.profiles.mobile_number IS
  'Customer mobile number (digits only, e.g. 9876543210). Ownership is NOT verified by SMS/WhatsApp in this model.';
COMMENT ON COLUMN public.profiles.mobile_verified IS
  'Whether mobile number ownership has been confirmed through a trusted channel. Defaults false; passkey login does not verify phone ownership.';
