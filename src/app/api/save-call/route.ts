import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      companyUrl,
      companyName,
      industry,
      language,
      voice,
      persona,
      pitchAngle,
      provider,
      durationSeconds,
      status,
      sentiment,
      transcript   // Array of { speaker, message, timestamp_ms }
    } = body;

    // 1. Insert call log
    const { data: callData, error: callError } = await supabase
      .from('call_logs')
      .insert({
        company_url: companyUrl,
        company_name: companyName,
        industry,
        language,
        voice,
        persona,
        pitch_angle: pitchAngle,
        provider: provider || 'ultravox',
        duration_seconds: durationSeconds || 0,
        status: status || 'completed',
        sentiment: sentiment || 'Neutral'
      })
      .select()
      .single();

    if (callError) {
      console.error('Error saving call log:', callError);
      return NextResponse.json({ error: 'Failed to save call log' }, { status: 500 });
    }

    // 2. Insert transcript messages (if any)
    if (transcript && Array.isArray(transcript) && transcript.length > 0) {
      const transcriptRows = transcript.map((t: any) => ({
        call_id: callData.id,
        speaker: t.speaker,
        message: t.message,
        timestamp_ms: t.timestamp_ms || 0
      }));

      const { error: txError } = await supabase
        .from('transcripts')
        .insert(transcriptRows);

      if (txError) {
        console.error('Error saving transcripts:', txError);
        // Don't fail the whole request, call log was already saved
      }
    }

    return NextResponse.json({
      success: true,
      callId: callData.id
    });

  } catch (error) {
    console.error('Error in save-call:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
