# Gold Signal Live

Website: GitHub Pages. Market data: Supabase Edge Function `market`.

## 1. Supabase
1. Create a free project at supabase.com.
2. Edge Functions → Deploy a new function, or use the CLI in this folder:

       npx supabase login
       npx supabase link --project-ref YOUR_PROJECT_REF
       npx supabase functions deploy market --no-verify-jwt


## 2. GitHub
1. Create a repository and push the contents of this folder to the `main` branch
   (include the hidden `.github` folder).
2. Settings → Pages → Source: **GitHub Actions**.
3. Actions → Deploy to GitHub Pages → Run workflow.

Site address: https://YOUR_USERNAME.github.io/REPO_NAME/

