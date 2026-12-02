// Supabase Edge Function: stream-auth
// 1. Issues temporary publishing credentials for authorised broadcasters.
// 2. Acts as MediaMTX HTTP authentication webhook to verify publish/read permissions.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const url = new URL(req.url);

  // MediaMTX HTTP auth webhook callback
  if (url.pathname.endsWith('/verify')) {
    const body = await req.json().catch(() => ({}));
    const action = body.action; // 'publish' or 'read'
    const path = body.path;
    const token = body.password || body.token || '';

    // Public read access for radio/tv playback paths
    if (action === 'read') {
      return new Response('ok', { status: 200 });
    }

    if (action === 'publish' && token) {
      const { data: session } = await supabase
        .from('stream_sessions')
        .select('*')
        .eq('token_hash', token)
        .eq('stream_path', `/${String(path).replace(/^\//, '')}`)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();

      if (session) {
        await supabase
          .from('stream_sessions')
          .update({ confirmed_by_server: true })
          .eq('id', session.id);
        return new Response('ok', { status: 200 });
      }
    }

    return new Response('Unauthorized', { status: 401 });
  }

  // Flutter client requests temporary publishing token
  const authHeader = req.headers.get('Authorization') || '';
  const jwt = authHeader.replace('Bearer ', '').trim();
  if (!jwt) {
    return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const { data: userData, error: userErr } = await supabase.auth.getUser(jwt);
  if (userErr || !userData.user) {
    return new Response(JSON.stringify({ error: 'Invalid session' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userData.user.id)
    .single();

  const allowedRoles = ['super_admin', 'admin', 'station_manager', 'broadcaster', 'presenter'];
  if (!profile || !allowedRoles.includes(profile.role)) {
    return new Response(JSON.stringify({ error: 'Broadcaster permission required' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const { streamPath = '/radio/main', protocol = 'webrtc', broadcastId = null } =
    await req.json().catch(() => ({}));

  const tempToken = crypto.randomUUID().replace(/-/g, '');
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  await supabase.from('stream_sessions').insert({
    broadcast_id: broadcastId,
    user_id: userData.user.id,
    stream_path: streamPath,
    protocol,
    token_hash: tempToken,
    expires_at: expiresAt,
  });

  return new Response(
    JSON.stringify({
      streamPath,
      publishToken: tempToken,
      expiresAt,
    }),
    {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});
