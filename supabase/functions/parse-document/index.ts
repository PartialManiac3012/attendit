// Supabase Edge Function: parse-document
// Parses uploaded academic calendars or timetables using an optional configured OCR provider
// (e.g. OCR_API_URL / OCR_API_KEY) and falls back to structured text extraction.
// Always returns draft items that require manual student verification.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { documentType, rawText = '', fileName = '', storagePath } = body as {
      documentType: 'calendar' | 'timetable';
      rawText?: string;
      fileName?: string;
      storagePath?: string;
    };

    if (storagePath && !storagePath.startsWith(`${userData.user.id}/`)) {
      return new Response(JSON.stringify({ error: 'Forbidden storage path' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let extractedText = rawText;

    // Optional server-side OCR hook if user configures OCR_API_URL in Supabase secrets
    const ocrUrl = Deno.env.get('OCR_API_URL');
    const ocrKey = Deno.env.get('OCR_API_KEY');
    if (!extractedText && storagePath && ocrUrl && ocrKey) {
      const { data: fileBlob } = await supabase.storage
        .from('evidence-locker')
        .download(storagePath);

      if (fileBlob) {
        const form = new FormData();
        form.append('file', fileBlob, fileName || 'document');
        const ocrResp = await fetch(ocrUrl, {
          method: 'POST',
          headers: { Authorization: `Bearer ${ocrKey}` },
          body: form,
        });
        if (ocrResp.ok) {
          const ocrJson = await ocrResp.json();
          extractedText = ocrJson.text ?? ocrJson.ParsedResults?.[0]?.ParsedText ?? '';
        }
      }
    }

    const lines = extractedText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    return new Response(
      JSON.stringify({
        documentType,
        fileName,
        requiresManualVerification: true,
        lineCount: lines.length,
        extractedText,
        lines,
        note: ocrUrl
          ? 'Text extracted via configured OCR endpoint. Review carefully before saving.'
          : 'No cloud OCR endpoint configured. Local heuristic parsing returned for manual verification.',
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected parsing error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
