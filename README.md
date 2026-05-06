# Bhavik - AI Cold Calling Voice Agent

This is a Next.js web application that demonstrates "Bhavik", an AI cold-calling voice agent. It scrapes a target company website (using an n8n webhook workflow), generates context, and initializes an Ultravox voice session to start a realistic cold call.

## Features
- **Premium UI**: Space Grotesk/Mono fonts, glassmorphism, responsive dashboard.
- **n8n Automation Integration**: Pre-built n8n workflow to scrape websites and use OpenAI to summarize company info.
- **Dynamic Context**: Connects to the backend to generate a tailored cold-calling prompt.
- **Voice Engine**: Connects to Ultravox for real-time streaming conversations.
- **Live Transcript & Waveform**: Visual indicators of the ongoing call.

## Architecture
1. **Frontend**: Next.js App Router (React)
2. **Backend APIs**: Next.js Route Handlers (`/api/prepare-context`, `/api/start-session`)
3. **Automation Layer**: n8n (Export included in `n8n/workflow.json`)
4. **Voice Agent**: Ultravox API

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Setup
1. Clone or download this repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set your environment variables in `.env.local`:
   ```env
   N8N_WEBHOOK_URL="http://localhost:5678/webhook/scrape-company"
   ULTRAVOX_API_KEY="your-ultravox-api-key"
   ```
   *(If not set, the app will run in simulation/fallback mode)*

### Running the App
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

## n8n Workflow Setup
1. Import `n8n/workflow.json` into your n8n instance.
2. Ensure you have an OpenAI node configured with your API credentials inside n8n.
3. Activate the webhook and copy its production URL.
4. Update the `N8N_WEBHOOK_URL` in your `.env.local` file.
