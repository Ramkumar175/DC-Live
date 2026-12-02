// Supabase Edge Function: livekit-token
// Issues short-lived LiveKit room JWTs for DCLive Meeting Rooms without exposing LiveKit secrets.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { AccessToken } from 'npm:livekit-server-sdk@2.9.1';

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
  const livekitApiKey = Deno.env.get('LIVEKIT_API_KEY')!;
  const livekitApiSecret = Deno.env.get('LIVEKIT_API_SECRET')!;
  const livekitUrl = Deno.env.get('LIVEKIT_URL') || 'wss://meet.dclive.in';

  const authHeader = req.headers.get('Authorization') || '';
  const jwt = authHeader.replace('Bearer ', '').trim();
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const { data: userData, error } = await supabase.auth.getUser(jwt);
  if (error || !userData.user) {
    return new Response(JSON.stringify({ error: 'Authentication required' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const { roomName = 'dclive-studio-meeting', canPublish = true } =
    await req.json().catch(() => ({}));

  const token = new AccessToken(livekitApiKey, livekitApiSecret, {
    identity: userData.user.id,
    name: userData.user.email || 'DCLive Member',
    ttl: '15m',
  });
  token.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: Boolean(canPublish),
    canSubscribe: true,
    canPublishData: true,
  });

  return new Response(
    JSON.stringify({
      token: await token.toJwt(),
      url: livekitUrl,
      roomName,
    }),
    {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});
