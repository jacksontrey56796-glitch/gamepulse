GAMEPULSE LIVE NEWS - DEPLOYMENT NOTES

This version replaces the demo stories with a live-news endpoint.

IMPORTANT: This version includes a Netlify Function at netlify/functions/news.js.
A simple Netlify Drop drag-and-drop deploy does not build/deploy serverless functions.
Deploy this version from a Git-connected Netlify site.

PHONE-FRIENDLY DEPLOY STEPS
1. Download this ZIP and extract it using your phone's Files/My Files app.
2. On github.com, create a new repository (public or private) named GamePulse.
3. Upload the extracted website files to the repository. Keep the folder structure:
   - netlify.toml at the repository root
   - netlify/functions/news.js inside the netlify/functions folder
   - index.html, app.js, style.css, manifest.json, sw.js, icon.svg at root
4. In Netlify, open your existing GamePulse site and go to Site configuration > Build & deploy > Continuous deployment.
5. Link the GitHub repository you created. Netlify should use netlify.toml and deploy the function.
6. After deployment, open your GamePulse URL and tap Refresh.

LIVE SOURCES INCLUDED
- Fortnite official news page
- EA Madden official news page
- Nintendo official news feed
- Nintendo Life, IGN and GameSpot feeds for relevant game stories
- Pokémon and Pokémon GO official news pages

HYPEX RULE
The HYPEX filter links directly to HYPEX's account. It does not invent or import leaks from other accounts. Automated reading of X posts is not included in this version because X access can require authentication/API access.

This is a first live-feed version. Some publishers may block server requests or change their page layout; the source status indicator shows how many sources responded. Headlines link to the original publishers.
