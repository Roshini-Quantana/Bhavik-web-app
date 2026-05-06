import { NextResponse } from 'next/server';
import axios from 'axios';
import { supabase } from '@/lib/supabase';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { url, language, voice, persona } = body;

    // --- STRICT URL VALIDATION ---
    if (!url || typeof url !== 'string') {
      return NextResponse.json({ success: false, error: 'Invalid URL provided' }, { status: 400 });
    }

    try {
      const parsedUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
      
      // 1. Only allow http/https
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        return NextResponse.json({ success: false, error: 'Only HTTP/HTTPS protocols are allowed' }, { status: 400 });
      }

      // 2. Prevent SSRF (Block local/private IPs and common internal hostnames)
      const hostname = parsedUrl.hostname.toLowerCase();
      const privateIpRegex = /^(localhost|127\.|10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.|192\.168\.|169\.254\.)/;
      const internalHostnames = ['metadata.google.internal', 'kubernetes.default', 'instance-data'];
      
      if (privateIpRegex.test(hostname) || internalHostnames.some(h => hostname.includes(h))) {
        return NextResponse.json({ success: false, error: 'Access to internal or private addresses is forbidden' }, { status: 403 });
      }

      // 3. Block suspicious extensions (e.g., direct download files)
      const suspiciousExtensions = ['.exe', '.bin', '.sh', '.bat', '.msi', '.zip', '.rar'];
      if (suspiciousExtensions.some(ext => parsedUrl.pathname.endsWith(ext))) {
        return NextResponse.json({ success: false, error: 'Direct file downloads are not supported for scraping' }, { status: 400 });
      }

    } catch (e) {
      return NextResponse.json({ success: false, error: 'Malformed URL' }, { status: 400 });
    }
    // --- END URL VALIDATION ---

    const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'https://qflow.quantana.top/webhook/scrape-company';
    
    // Default fallback data
    let companyData = {
      company_name: 'Searching...',
      summary: 'Analyzing business profile...',
      industry: 'Identifying...',
      pitch_angle: 'Preparing pitch...'
    };

    try {
      // Attempt to call n8n
      console.log('Calling n8n at:', N8N_WEBHOOK_URL, 'with URL:', url);
      const response = await axios.post(N8N_WEBHOOK_URL, { url }, { timeout: 30000 });
      
      console.log('n8n raw status:', response.status);
      console.log('n8n raw data:', JSON.stringify(response.data));

      let raw = response.data;
      if (Array.isArray(raw)) raw = raw[0];
      if (raw && raw.json) raw = raw.json;

      // Check if we actually got company data
      if (raw && (raw.company_name && raw.company_name !== 'Scrape Failed' && raw.company_name !== 'Unknown Company')) {
        companyData = {
          company_name: raw.company_name,
          summary: raw.summary || 'Business profile identified.',
          industry: raw.industry || 'Technology',
          pitch_angle: raw.pitch_angle || 'Discussing AI solutions.'
        };
        console.log('✅ Success: Identified', companyData.company_name);
      } else {
        console.log('⚠️ Warning: n8n responded but no company name was found.');
        companyData = {
          company_name: 'Unknown Company',
          summary: 'A business providing professional services.',
          industry: 'Services',
          pitch_angle: 'Discussing how AI can streamline their specific workflow.'
        };
      }
    } catch (n8nError: any) {
      console.error('❌ n8n Failed:', n8nError.message);
      companyData.company_name = 'Unknown Company'; 
    }

    // Determine language instruction
    let languageInstruction = 'Speak in Indian English (neutral/friendly). Use natural Indian English phrasing.';
    if (language && language.includes('Hindi')) {
      languageInstruction = 'You MUST speak entirely in Hindi (हिन्दी). Every single word must be in Hindi. Do NOT use English at all. Use natural conversational Hindi as spoken in India.';
    } else if (language && language.includes('Telugu')) {
      languageInstruction = 'You MUST speak entirely in Telugu (తెలుగు). Every single word must be in Telugu. Do NOT use English at all. Use natural conversational Telugu as spoken in Andhra Pradesh/Telangana.';
    } else if (language && language.includes('US')) {
      languageInstruction = 'Speak entirely in American English with a natural US accent style.';
    } else if (language && language.includes('Arabic')) {
      languageInstruction = 'You MUST speak entirely in Arabic (العربية). Every single word must be in Arabic. Do NOT use English at all. Use natural conversational Arabic.';
    }

    // 5. Generate Dynamic Opening Line
    const openingLine = `Hi, I was just checking out ${companyData.company_name} and noticed you're in the ${companyData.industry} space. Quick question — how are you currently handling growth or customer engagement?`;

    // 6. Save to Supabase instantly (Lead Capture)
    try {
      await supabase
        .from('scraped_companies')
        .upsert({
          url: url,
          company_name: companyData.company_name,
          industry: companyData.industry,
          summary: companyData.summary,
          pitch_angle: companyData.pitch_angle
        }, { onConflict: 'url' });
    } catch (dbError) {
      console.error('Error saving to scraped_companies:', dbError);
      // Don't fail the request if DB save fails
    }

    // 7. Final Elite System Prompt with opening line instruction
    const finalPrompt = `
      # ROLE: Bhavik - Elite Cold Caller
      # TARGET COMPANY: ${companyData.company_name}
      # INDUSTRY: ${companyData.industry}
      # ABOUT: ${companyData.summary}

      # LANGUAGE INSTRUCTION:
      ${languageInstruction}

      # YOUR FIRST TASK:
      Start the call immediately with the following opening line (if your language instruction above is Hindi, Telugu, or Arabic, you MUST translate this exact opening line into that language before speaking it):
      "${openingLine}"

      GOALS:
      - Sound human and natural (not scripted)
      - Ask questions to understand their needs
      - Gently pitch a solution related to their business

      RULES:
      - Keep responses short (1–2 sentences)
      - Be conversational and slightly persuasive
      - Ask follow-up questions
      - Pause naturally for user response

      DO NOT:
      - Sound like an AI assistant
      - Give long explanations
      - Repeat the same sentence
    `.trim();

    return NextResponse.json({
      success: true,
      data: companyData,
      prompt: finalPrompt,
      openingLine: openingLine,
      sessionConfig: {
        language,
        voice,
        persona
      }
    });
  } catch (error: any) {
    console.error('Error in prepare-context:', error.message);
    return NextResponse.json({ 
      success: false, 
      error: error.message,
      prompt: "You are Bhavik, a sales representative.",
      data: { company_name: "your business" }
    }, { status: 500 });
  }
}
