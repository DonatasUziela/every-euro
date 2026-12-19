export default {
  fetch() {
    const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: publishableKey } = process.env;
    const configured = url?.startsWith('https://') && publishableKey?.startsWith('sb_publishable_');
    return Response.json(
      configured ? { url, publishableKey } : { error: 'Supabase setup is required.' },
      {
        status: configured ? 200 : 503,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  },
};
