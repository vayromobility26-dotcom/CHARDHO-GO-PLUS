# CHARDHO GO+ Flutter customer app

The original HTML/CSS/JavaScript website remains in the parent directory. This
Flutter app is a separate Android/iOS customer application.

## Run locally

Copy `env/development.example.json` to `env/development.json`, then run:

```powershell
flutter pub get
flutter run --dart-define-from-file=env/development.json
```

`SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are public client configuration.
Never put a Supabase `service_role` key in a mobile application. Provide
`FASTAPI_BASE_URL` when the existing backend URL is known.

## Included integration

- Supabase PKCE sessions with email one-time-code sign-in/registration and
  Google OAuth.
- Authenticated profile upsert into the existing `public.profiles` table
  (`id`, `email`, `full_name`, and `phone`); this app creates no database tables.
- Vehicle visibility check against `public.vehicles`.
- Location permission handling, Hindupur destination list, and the original
  straight-line fare/time estimate rules.
- A FastAPI HTTP transport that sends the current Supabase access token.

The source workspace did not contain the FastAPI backend or its route contract.
Consequently, no ride-creation endpoint is guessed or called; ride review is
explicitly a preview until the actual backend route and request schema are
provided. The rides, locations, payments, and ride-history tables are left
untouched.

## Google OAuth setup

1. In Google Cloud Console, configure the OAuth consent screen and create a
   **Web application** OAuth client.
2. In Google’s client settings, add this Authorized redirect URI:
   `https://hgkymgdakvmbnlebkrom.supabase.co/auth/v1/callback`
3. In Supabase, enable **Authentication → Providers → Google** and enter the
   generated Google Client ID and Client Secret.
4. In Supabase **Authentication → URL Configuration**, add this exact mobile
   redirect URI to the redirect allow list:
   `com.chardho.chardho_go_plus://login-callback`
5. The Android intent filter and iOS URL scheme for that redirect are already
   configured in this Flutter project.

Google OAuth cannot complete until the provider is enabled and its Google
credentials are entered in Supabase.

## Notes

- GPS pickup requires device location permission. iOS and Android permission
  declarations are included.
- Fare/time values are illustrative straight-line estimates, not live routing.
- Run `flutter test` and `flutter analyze` from this directory.
