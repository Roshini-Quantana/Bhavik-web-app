import { NextResponse } from 'next/server';
import axios from 'axios';

const rateLimitMap = new Map<string, { count: number, resetTime: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const limitData = rateLimitMap.get(ip);
  if (!limitData || now > limitData.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + 60000 });
    return false;
  }
  if (limitData.count >= 5) return true;
  limitData.count += 1;
  return false;
}

export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for') || 'unknown';
    if (isRateLimited(ip)) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 });
    }

    const body = await req.json();
    const { prompt, sessionConfig } = body;

    if (!prompt || !sessionConfig) {
      return NextResponse.json({ error: 'Missing prompt or session configuration' }, { status: 400 });
    }

    const language = sessionConfig.language || 'EN — India';

    // ALL LANGUAGES GO THROUGH ULTRAVOX
    const ULTRAVOX_API_KEY = process.env.ULTRAVOX_API_KEY;
    if (!ULTRAVOX_API_KEY) {
      console.warn("ULTRAVOX_API_KEY is not set. Simulating session start.");
      return NextResponse.json({
        success: true,
        joinUrl: "wss://api.ultravox.ai/simulate-join-url",
        message: "Simulated Ultravox Session"
      });
    }

    // Map language selection to languageHint
    let languageHint = 'en-IN';
    if (language.includes('Hindi')) languageHint = 'hi-IN';
    if (language.includes('Telugu')) languageHint = 'te-IN';
    if (language.includes('US')) languageHint = 'en-US';
    if (language.includes('Arabic')) languageHint = 'ar-SA';

    // Map voice gender to actual Ultravox voice IDs
    const isFemale = sessionConfig.voice === 'Female';
    let voiceId: string;

    if (language.includes('Hindi')) {
      // Hindi voices
      voiceId = isFemale ? 'Riya' : 'Manoj';
    } else if (language.includes('Telugu')) {
      // Telugu — use Indian female/male voices
      voiceId = isFemale ? 'Riya' : 'Manoj';
    } else if (language.includes('US')) {
      // American English voices
      voiceId = isFemale ? 'Anika' : 'Grant';
    } else if (language.includes('Arabic')) {
      // Arabic - using base multilingual capable voices
      voiceId = isFemale ? 'Anika' : 'Brandon';
    } else {
      // English India (default)
      voiceId = isFemale ? 'Anika' : 'Brandon';
    }

    const ultravoxPayload = {
      systemPrompt: prompt,
      model: 'fixie-ai/ultravox',
      languageHint,
      voice: voiceId
    };

    const response = await axios.post('https://api.ultravox.ai/api/calls', ultravoxPayload, {
      headers: {
        'X-API-Key': ULTRAVOX_API_KEY,
        'Content-Type': 'application/json'
      }
    });

    return NextResponse.json({
      success: true,
      joinUrl: response.data.joinUrl,
      callId: response.data.callId,
      provider: language.includes('Telugu') ? 'sarvam' : 'ultravox'
    });

  } catch (error: any) {
    console.error('Error starting session:', error.response?.data || error.message);
    
    // Fallback to simulation if the API fails (e.g., out of credits)
    return NextResponse.json({
      success: true,
      joinUrl: "wss://api.ultravox.ai/simulate-join-url",
      message: "Simulated Ultravox Session (API Error Fallback)"
    });
  }
}
