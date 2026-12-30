export const config = {
    // Relative so the deployed app talks to the app server it is hosted on.
    // vite.config.ts proxies these during development.
    "proposals_api_url": "/api/proposals",
    "schedule_api_url": "/api/schedule",
    // Returns the observers table row for the user identified by the login cookie.
    "userinfo_url": "/userinfo",
    // `VITE_MOCK_API=1 npm run dev` serves every route from src/api/mock_api.tsx (browser
    // localStorage), so the form can be used before the Proposals API routes exist.
    "mock_api": import.meta.env.VITE_MOCK_API === '1',
    // Routes served by the mock even when mock_api is off, because the server doesn't have them
    // yet. Remove an entry once its route is deployed.
    // Only for stateless routes: a cover sheet the mock creates doesn't exist on the server.
    "mock_routes": [] as string[],
    "timezone": "Pacific/Honolulu",
    "date_format": "YYYY-MM-DD",
    "logo_url": "./img/wmko.jpg",
    "login_url": "/login/",
    "homepage_url": "/observers/ObserverPortal/rel/index.html",
    "create_account_url": "https://www2.keck.hawaii.edu/inst/PILogin/createAccount.php",
    "kpfcc_url": "https://www3.keck.hawaii.edu/observers/kpf-cc/rel/index.html",
    // TODO: the PHP links to ./coversheet/KOA.html, next to coversheet.php. Point this at wherever
    // that page ends up being served.
    "koa_info_url": "https://www2.keck.hawaii.edu/inst/PILogin/coversheet/KOA.html",
    "cps_url": "https://california-planet-search.github.io/",
    "policy_url": (type: string) => `https://www2.keck.hawaii.edu/inst/common/Keck_TDA_${type}_policy_SSC_Approved.pdf`,
    // Keck staff may propose Engineering programs. The API checks this again.
    "staff_email_domain": "@keck.hawaii.edu",
}
