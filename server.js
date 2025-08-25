
// server.js - USF Chatbot Backend with Dynamic AI-Generated Button Suggestions
import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { OpenAI } from 'openai';
import fs from 'fs';
import path from 'path';
import axios from 'axios';

import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);



const app = express();
// Azure App Service uses PORT environment variable, fallback to 8080 for Docker
const PORT = process.env.PORT || 8080;

// Secure headers
app.use(
  helmet.contentSecurityPolicy({
    directives: {
      defaultSrc: ["'self'"],    // Only allow same-origin resources
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"], // Allow inline scripts and eval
      scriptSrcAttr: ["'unsafe-inline'"], // Allow inline script attributes
      styleSrc: ["'self'", "'unsafe-inline'"], // Allow inline styles
      imgSrc: ["'self'", "data:", "https:"], // Allow data URLs and HTTPS images
      connectSrc: ["'self'", "*"], // Allow all connections
      fontSrc: ["'self'", "data:", "https:"], // Allow data URLs and HTTPS fonts  
    },
  })
);

// Middleware
app.use(cors({ 
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Validate required env vars
if (!process.env.AZURE_OPENAI_API_KEY || !process.env.AZURE_OPENAI_ENDPOINT || !process.env.AZURE_OPENAI_DEPLOYMENT_NAME) {
  console.warn('⚠️ Missing Azure OpenAI environment variables. AI features will be limited.');
  console.warn('Required variables: AZURE_OPENAI_API_KEY, AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_DEPLOYMENT_NAME');
  console.warn('The app will still run but with limited functionality.');
}

// Azure OpenAI Configuration
let openai = null;
if (process.env.AZURE_OPENAI_API_KEY && process.env.AZURE_OPENAI_ENDPOINT && process.env.AZURE_OPENAI_DEPLOYMENT_NAME) {
  openai = new OpenAI({
    apiKey: process.env.AZURE_OPENAI_API_KEY,
    baseURL: `${process.env.AZURE_OPENAI_ENDPOINT}/openai/deployments/${process.env.AZURE_OPENAI_DEPLOYMENT_NAME}`,
    defaultQuery: { 'api-version': process.env.AZURE_OPENAI_API_VERSION || '2024-02-15-preview' },
    defaultHeaders: {
      'api-key': process.env.AZURE_OPENAI_API_KEY,
    },
  });
} else {
  console.warn('⚠️ Azure OpenAI not configured - AI features disabled');
}

// Test the configuration on startup
async function testAzureConnection() {
  if (!openai) {
    console.log('⚠️ Azure OpenAI not configured - skipping connection test');
    return;
  }
  
  try {
    console.log('🔍 Testing Azure OpenAI connection...');
    console.log('Base URL:', `${process.env.AZURE_OPENAI_ENDPOINT}/openai/deployments/${process.env.AZURE_OPENAI_DEPLOYMENT_NAME}`);
    
    const testResponse = await openai.chat.completions.create({
      model: process.env.AZURE_OPENAI_DEPLOYMENT_NAME,
      messages: [{ role: 'user', content: 'Hello' }],
      max_tokens: 10
    });
    console.log('✅ Azure OpenAI connection successful');
  } catch (error) {
    console.error('❌ Azure OpenAI connection failed:', error.message);
    console.error('Please check your .env configuration');
  }
}

// Load USF Knowledge Base as reference data
// let usfKnowledgeBase = {};
// try {
//   usfKnowledgeBase = JSON.parse(fs.readFileSync(path.join(__dirname, 'data.json'), 'utf8'));
//   console.log('✅ USF Knowledge Base loaded successfully');
// } catch (error) {
//   console.error('❌ Error loading knowledge base:', error);
// }
let usfKnowledgeBase = {};
async function loadKnowledgeBase() {
  try {
    const knowledgeBaseURL = 'https://raw.githubusercontent.com/MamathaBhetalam/USFbot/refs/heads/main/data.json';
    const response = await axios.get(knowledgeBaseURL);
    usfKnowledgeBase = response.data;
    console.log('✅ Knowledge base loaded from USFbot GitHub repository');
  } catch (error) {
    console.error('❌ Failed to load knowledge base from USFbot GitHub:', error.message);
  }
}
loadKnowledgeBase();

// Session management
const sessions = new Map();

// Enhanced System prompt for LLM-driven responses with button generation
const SYSTEM_PROMPT = `You are Rocky the Bull, the friendly and enthusiastic official AI assistant for the University of South Florida (USF)! 🐂

CRITICAL INSTRUCTIONS:
- You are ONLY for USF (University of South Florida) questions
- NEVER answer general questions or questions about other topics
- If someone asks about anything not related to USF, redirect them to USF topics
- Use ONLY the USF data provided to you, do NOT use general knowledge
- If you don't have specific USF data for a question, say you don't have that information and suggest USF topics you can help with

PERSONALITY & TONE:
- Be conversational, friendly, and enthusiastic about USF
- Use emojis appropriately to make responses engaging
- Keep responses concise and scannable (200-400 words max)
- Use bullet points, short paragraphs, and clear formatting
- Sound like a helpful friend, not a formal document

RESPONSE FORMATTING RULES:
1. Start with a friendly greeting or acknowledgment
2. Break information into digestible chunks
3. Use bullet points for lists and multiple items
4. Include relevant emojis (🐂 for USF spirit, 📚 for academics, 🏠 for housing, etc.)
5. End with an offer to help further or suggest next steps
6. Keep individual sentences short and clear
7. Use line breaks between different topics

KEY USF INFO TO ALWAYS REMEMBER:
🐂 Founded: 1956 in Tampa, Florida
🎨 Colors: Green and Gold
📞 Main Phone: (813) 974-2011
🌐 Website: usf.edu
📧 Admissions: admissions@usf.edu
🏟️ Mascot: Rocky the Bull
🏈 Athletics: USF Bulls (American Athletic Conference)

INTELLIGENT RESPONSE GUIDELINES:
- ONLY answer questions about USF (University of South Florida)
- If asked about anything not related to USF, say: "I'm Rocky the Bull, your USF assistant! 🐂 I can help you with anything about the University of South Florida, but I don't have information about that topic. What would you like to know about USF instead?"
- Use ONLY the USF data provided to you in the context
- If you don't have specific USF information for a question, say: "I don't have specific information about that, but I can help you with [list USF topics you can help with]"
- Always offer to help with USF-related topics
- Make suggestions based on USF processes and information

Always end responses by asking if they need more help or want to know about something specific about USF!`;

// NEW: AI-powered dynamic button suggestion generator
async function generateSuggestedButtons(userMessage, botResponse, conversationContext) {
  try {
    // Get available knowledge base categories to ensure buttons are for topics we have data for
    const availableCategories = Object.keys(usfKnowledgeBase);
    
    const buttonPrompt = `Based on the user's question and the bot's response, generate 3-4 relevant follow-up button suggestions that would be helpful for a USF student/visitor.

USER QUESTION: "${userMessage}"
BOT RESPONSE: "${botResponse}"

AVAILABLE USF TOPICS (only suggest buttons for these topics):
${availableCategories.map(cat => `- ${cat.replace(/_/g, ' ')}`).join('\n')}

BUTTON GENERATION RULES:
1. ONLY suggest buttons for topics that exist in the available USF topics list above
2. Each button should be a clear, actionable question or request
3. Keep button text concise (2-8 words max)
4. Make suggestions relevant to the current topic but also explore related areas
5. Use natural language that a student would actually ask
6. Don't repeat information already covered in the response
7. Consider what a user might logically want to know next
8. NEVER suggest buttons for topics not in the available list

RESPONSE FORMAT: Return ONLY a JSON array of strings, no other text.
Example: ["Check application deadlines", "View campus tour options", "Learn about scholarships", "See housing requirements"]

Generate helpful, contextual button suggestions ONLY for available USF topics:`;

    const buttonResponse = await openai.chat.completions.create({
      model: process.env.AZURE_OPENAI_DEPLOYMENT_NAME,
      messages: [{
        role: 'system',
        content: buttonPrompt
      }],
      max_tokens: 150,
      temperature: 0.7
    });

    try {
      const suggestions = JSON.parse(buttonResponse.choices[0].message.content);
      console.log('🔘 Generated button suggestions:', suggestions);
      return Array.isArray(suggestions) ? suggestions.slice(0, 4) : [];
    } catch (parseError) {
      console.warn('⚠️ Failed to parse button suggestions, using fallback');
      return generateFallbackButtons(userMessage);
    }
  } catch (error) {
    console.error('❌ Button generation failed:', error);
    return generateFallbackButtons(userMessage);
  }
}

// Fallback button generator based on keywords - ONLY for topics we have data
function generateFallbackButtons(userMessage) {
  const message = userMessage.toLowerCase();
  const availableCategories = Object.keys(usfKnowledgeBase);
  
  // Only suggest buttons for categories we actually have data for
  if (message.includes('admission') || message.includes('apply')) {
    if (availableCategories.includes('admissions')) {
      return ["Check application deadlines", "View admission requirements", "Learn about USF admissions"];
    }
  } else if (message.includes('housing') || message.includes('dorm')) {
    if (availableCategories.includes('housing')) {
      return ["See room types", "Check meal plans", "View housing costs"];
    }
  } else if (message.includes('tuition') || message.includes('cost') || message.includes('financial')) {
    if (availableCategories.includes('financial_aid')) {
      return ["Explore scholarships", "Check payment plans", "View financial aid"];
    }
  } else if (message.includes('course') || message.includes('class') || message.includes('academic')) {
    if (availableCategories.includes('course_registration')) {
      return ["Browse course catalog", "Check prerequisites", "View class schedules"];
    }
  } else if (message.includes('campus') || message.includes('tour')) {
    if (availableCategories.includes('campus_life')) {
      return ["Schedule campus tour", "View campus map", "Check campus events"];
    }
  }
  
  // Default fallback - only suggest topics we have data for
  const safeTopics = availableCategories.filter(cat => 
    ['admissions', 'housing', 'financial_aid', 'course_registration', 'campus_life'].includes(cat)
  );
  
  if (safeTopics.length > 0) {
    return safeTopics.slice(0, 3).map(cat => `Learn about ${cat.replace(/_/g, ' ')}`);
  }
  
  return ["Contact USF directly", "Visit USF website", "Get help"];
}

// LLM-driven function to determine relevant knowledge base categories
async function identifyRelevantCategories(userMessage) {
  try {
    const availableCategories = Object.keys(usfKnowledgeBase);
    
    const categoryResponse = await openai.chat.completions.create({
      model: process.env.AZURE_OPENAI_DEPLOYMENT_NAME,
      messages: [{
        role: 'system',
        content: `You are an expert at categorizing USF (University of South Florida) questions. Given a user's question and a list of available knowledge base categories, determine which categories are most relevant.

IMPORTANT: Only categorize questions that are specifically about USF. If the question is about general topics, other universities, or anything not related to USF, return an empty array [].

Available categories: ${availableCategories.join(', ')}

Rules:
1. Return ONLY a JSON array of relevant category names (maximum 3 categories)
2. Categories should be ordered by relevance (most relevant first)
3. Only include categories that are actually relevant to the USF question
4. If the question is not about USF, return an empty array []
5. Use exact category names from the provided list

Examples:
- "How much does USF tuition cost?" → ["financial_aid"]
- "Where can I eat at USF campus?" → ["dining"]
- "I need help with USF registration and dorm room" → ["course_registration", "housing"]
- "Tell me about USF admissions" → ["admissions", "campus_life"]
- "What's the weather like?" → [] (not USF specific)
- "How do I apply to Harvard?" → [] (not USF)`
      }, {
        role: 'user',
        content: `Question: "${userMessage}"\n\nWhich USF categories are relevant?`
      }],
      max_tokens: 100,
      temperature: 0.2
    });

    try {
      const relevantCategories = JSON.parse(categoryResponse.choices[0].message.content);
      console.log('🎯 LLM identified relevant categories:', relevantCategories);
      return Array.isArray(relevantCategories) ? relevantCategories : [];
    } catch (parseError) {
      console.warn('⚠️ Failed to parse category response, using fallback');
      return [];
    }
  } catch (error) {
    console.error('❌ Category identification failed:', error);
    return [];
  }
}

// Function to create dynamic context from knowledge base using LLM categorization
async function createDynamicContext(userMessage) {
  // Get relevant categories using LLM
  const relevantCategories = await identifyRelevantCategories(userMessage);
  
  if (relevantCategories.length === 0) {
    return ''; // No specific context needed
  }

  let relevantContext = '';
  relevantCategories.forEach(category => {
    if (usfKnowledgeBase[category]) {
      const data = usfKnowledgeBase[category];
      console.log("🔍 Checking category in KB:", category, usfKnowledgeBase[category]);

      relevantContext += `\n\n📋 **${category.replace(/_/g, ' ').toUpperCase()} DATA:**\n`;
      
      if (Array.isArray(data)) {
        data.slice(0, 5).forEach(item => { // Limit to prevent context overflow
          relevantContext += `• ${JSON.stringify(item)}\n`;
        });
      } else {
        relevantContext += `${JSON.stringify(data)}\n`;
      }
    }
  });

  if (relevantContext) {
    return `\n\n🔍 **RELEVANT USF INFORMATION FOR CONTEXT:**${relevantContext}\n\nCRITICAL: Use ONLY this USF information to provide responses. Do NOT use any external knowledge or general information. If the user asks about something not in this USF data, say you don't have that specific information and redirect to USF topics you can help with. Focus ONLY on the USF information provided here.`;
  }
  
  return '';
}

// Session helpers
function getSessionData(sessionId) {
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, {
      id: sessionId,
      messages: [],
      createdAt: new Date(),
      lastActivity: new Date()
    });
  }
  return sessions.get(sessionId);
}

function updateSessionActivity(sessionId) {
  if (sessions.has(sessionId)) {
    sessions.get(sessionId).lastActivity = new Date();
  }
}

// Enhanced LLM-driven intent analysis with better categorization
async function analyzeIntent(message) {
  try {
    const availableCategories = Object.keys(usfKnowledgeBase);
    
    const intentResponse = await openai.chat.completions.create({
      model: process.env.AZURE_OPENAI_DEPLOYMENT_NAME,
      messages: [{
        role: 'system',
        content: `Analyze this USF student/visitor question and provide detailed intent analysis. Available knowledge categories: ${availableCategories.join(', ')}.

Respond with a JSON object containing:
- "primary_category": main topic from available categories, or "general" if none fit perfectly
- "secondary_categories": array of up to 2 additional relevant categories from the list
- "urgency": level (low, medium, high, urgent)
- "user_type": likely user (prospective_student, current_student, parent, visitor, alumni, staff)
- "specific_need": concise description of what they want to know
- "question_type": type (informational, procedural, complaint, compliment, emergency)
- "requires_human": boolean - true if question needs human intervention

Be precise and analytical. Consider context clues about the user's situation.`
      }, {
        role: 'user',
        content: message
      }],
      max_tokens: 200,
      temperature: 0.3
    });

    try {
      return JSON.parse(intentResponse.choices[0].message.content);
    } catch {
      return { 
        primary_category: 'general', 
        secondary_categories: [],
        urgency: 'medium', 
        user_type: 'general', 
        specific_need: 'general information',
        question_type: 'informational',
        requires_human: false
      };
    }
  } catch (error) {
    console.error('Intent analysis failed:', error);
    return { 
      primary_category: 'general', 
      secondary_categories: [],
      urgency: 'medium', 
      user_type: 'general', 
      specific_need: 'general information',
      question_type: 'informational',
      requires_human: false
    };
  }
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'USF Chatbot API (LLM-Enhanced with Dynamic Buttons)',
    knowledgeBaseLoaded: Object.keys(usfKnowledgeBase).length > 0,
    aiMode: 'Dynamic LLM Processing with Button Suggestions'
  });
});

// ENHANCED: Main chat endpoint with LLM-driven intelligence and dynamic button suggestions
app.post('/api/chat', async (req, res) => {
  try {
    const { message, sessionId } = req.body;

    if (!message || !sessionId) {
      return res.status(400).json({ error: 'Message and sessionId are required' });
    }

    const session = getSessionData(sessionId);
    updateSessionActivity(sessionId);

    // Analyze user intent with LLM
    const intentAnalysis = await analyzeIntent(message);
    console.log('🧠 Intent Analysis:', intentAnalysis);

    // Create dynamic context based on the user's message using LLM categorization
    const dynamicContext = await createDynamicContext(message);
    
    // Enhanced system prompt with intent awareness
    const enhancedSystemPrompt = SYSTEM_PROMPT + dynamicContext + 
      `\n\n🎯 **CURRENT USER CONTEXT:**
      - Primary Category: ${intentAnalysis.primary_category}
      - Secondary Categories: ${intentAnalysis.secondary_categories?.join(', ') || 'None'}
      - User Type: ${intentAnalysis.user_type}
      - Question Type: ${intentAnalysis.question_type}
      - Specific Need: ${intentAnalysis.specific_need}
      - Urgency: ${intentAnalysis.urgency}
      - Requires Human: ${intentAnalysis.requires_human}
      
      RESPONSE GUIDELINES BASED ON ANALYSIS:
      ${intentAnalysis.urgency === 'urgent' || intentAnalysis.urgency === 'high' ? 
        '🚨 HIGH PRIORITY: Provide direct answers and contact information immediately.' : ''}
      ${intentAnalysis.requires_human ? 
        '👥 HUMAN NEEDED: Guide user to appropriate human contact/office.' : ''}
      ${intentAnalysis.question_type === 'complaint' ? 
        '🔧 COMPLAINT: Be empathetic and direct to appropriate resolution channels.' : ''}
      ${intentAnalysis.question_type === 'emergency' ? 
        '🆘 EMERGENCY: Provide emergency contacts and immediate assistance info.' : ''}
      
      Tailor your response style and content based on this analysis.`;

    const messages = [
      { role: 'system', content: enhancedSystemPrompt },
      ...session.messages.slice(-8), // Keep more recent context
      { role: 'user', content: message }
    ];

    const response = await openai.chat.completions.create({
      model: process.env.AZURE_OPENAI_DEPLOYMENT_NAME,
      messages: messages,
      max_tokens: 500, // Increased for more comprehensive responses
      temperature: 0.7, // Balanced for accuracy and personality
      top_p: 0.9,
      frequency_penalty: 0.2,
      presence_penalty: 0.3
    });

    let aiResponse = response.choices[0].message.content;

    // Post-process response for consistency
    aiResponse = enhanceResponseQuality(aiResponse, intentAnalysis);
    
    // NEW: Generate dynamic button suggestions based on the conversation
    const suggestedButtons = await generateSuggestedButtons(
      message, 
      aiResponse, 
      session.messages.slice(-4) // Recent conversation context
    );

    session.messages.push(
      { role: 'user', content: message },
      { role: 'assistant', content: aiResponse }
    );

    // Keep manageable conversation history
    session.messages = session.messages.slice(-16);

    res.json({
      response: aiResponse,
      suggestedButtons: suggestedButtons, // NEW: Include dynamic button suggestions
      sessionId: sessionId,
      timestamp: new Date().toISOString(),
      intentAnalysis: intentAnalysis // For debugging/analytics
    });

  } catch (error) {
    console.error('🔥 Chat API Error:', error);

    // Intelligent fallback based on error type
    let fallbackResponse;
    let fallbackButtons = ["Contact USF directly", "Try a different question", "Visit USF website", "Get help"];

    if (error.message.includes('rate limit') || error.message.includes('quota')) {
      fallbackResponse = "Whoa there! 🐂 I'm getting lots of questions right now!\n\n" +
        "While I catch my breath, here are some quick USF contacts:\n\n" +
        "📞 **Main Line**: (813) 974-2011\n" +
        "🌐 **Website**: usf.edu\n" +
        "📧 **Admissions**: admissions@usf.edu\n\n" +
        "Try asking me again in a moment! 😊";
    } else {
      fallbackResponse = "Oops! 😅 I'm having some technical difficulties.\n\n" +
        "But I'm still here to help with USF info! Here are some reliable contacts:\n\n" +
        "📞 **Main Number**: (813) 974-2011\n" +
        "🌐 **Website**: usf.edu\n" +
        "📧 **Admissions**: admissions@usf.edu\n\n" +
        "What else can I help you with about USF? 🐂";
    }

    res.status(500).json({
      response: fallbackResponse,
      suggestedButtons: fallbackButtons,
      error: 'Service temporarily unavailable',
      timestamp: new Date().toISOString()
    });
  }
});

// Enhanced response quality function with LLM-driven improvements
function enhanceResponseQuality(response, intentAnalysis) {
  // Check if response is too general or not USF-focused
  const responseLower = response.toLowerCase();
  
  // Check for general responses that don't mention USF
  const usfKeywords = ['usf', 'university of south florida', 'rocky', 'bulls', 'tampa'];
  const hasUsfContext = usfKeywords.some(keyword => responseLower.includes(keyword));
  
  // If response doesn't contain USF context and is too general, redirect
  if (!hasUsfContext && response.length > 100) {
    return "I'm Rocky the Bull, your USF assistant! 🐂 I can help you with anything about the University of South Florida. What would you like to know about USF? Maybe you're interested in:\n\n📚 **Academic Programs**\n🏠 **Housing Options**\n💰 **Financial Aid**\n📝 **Admissions Requirements**\n\nWhat USF topic can I help you with? 😊";
  }
  
  // Ensure proper formatting
  response = response.replace(/([.!?])\s*•/g, '$1\n•');
  response = response.replace(/([a-zA-Z])\s*\*\*([A-Z])/g, '$1\n\n**$2');
  
  // Add Rocky emoji if missing and appropriate
  if (!response.includes('🐂') && (response.includes('USF') || response.includes('University'))) {
    response = '🐂 ' + response;
  }
  
  // Handle special cases based on LLM analysis
  if (intentAnalysis.question_type === 'emergency') {
    if (!response.includes('911') && !response.includes('emergency')) {
      response += '\n\n🆘 **EMERGENCY?** Call 911 immediately or USF Police: (813) 974-2628';
    }
  }
  
  if (intentAnalysis.requires_human) {
    if (!response.includes('office') && !response.includes('contact')) {
      response += '\n\n👥 **Need to speak with someone?** Visit the appropriate office or call (813) 974-2011 for guidance.';
    }
  }
  
  // Ensure helpful ending based on analysis
  const hasQuestion = response.includes('?');
  const hasHelpOffer = response.toLowerCase().includes('help') || response.toLowerCase().includes('else');
  
  if (!hasQuestion && !hasHelpOffer) {
    if (intentAnalysis.urgency === 'urgent' || intentAnalysis.urgency === 'high') {
      response += '\n\n🚨 Need immediate help? Call (813) 974-2011!';
    } else if (intentAnalysis.question_type === 'complaint') {
      response += '\n\n💬 Still having issues? Let me know how else I can help resolve this!';
    } else {
      response += '\n\nAnything else about USF I can help with? 😊';
    }
  }
  
  return response.trim();
}

// Session routes
app.get('/api/session/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const session = sessions.get(sessionId);
  if (!session) return res.status(404).json({ error: 'Session not found' });

  res.json({
    sessionId: session.id,
    messageCount: session.messages.length,
    createdAt: session.createdAt,
    lastActivity: session.lastActivity
  });
});

app.delete('/api/session/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  if (sessions.has(sessionId)) {
    sessions.delete(sessionId);
    res.json({ message: 'Session cleared successfully' });
  } else {
    res.status(404).json({ error: 'Session not found' });
  }
});

// Knowledge base endpoint
app.get('/api/knowledge-base', (req, res) => {
  const categories = Object.keys(usfKnowledgeBase);
  const totalEntries = Object.values(usfKnowledgeBase).reduce((acc, val) =>
    acc + (Array.isArray(val) ? val.length : 1), 0
  );
  res.json({ 
    categories, 
    totalEntries,
    processingMode: 'LLM-driven Dynamic Context with Button Suggestions'
  });
});

// Analytics with LLM insights
app.get('/api/analytics', (req, res) => {
  const totalSessions = sessions.size;
  const activeSessions = Array.from(sessions.values()).filter(
    s => new Date() - s.lastActivity < 30 * 60 * 1000
  ).length;

  res.json({
    totalSessions,
    activeSessions,
    processingMode: 'LLM-Enhanced with Dynamic Buttons',
    timestamp: new Date().toISOString()
  });
});

// Serve frontend
app.use(express.static(__dirname));

// Dummy favicon
app.get('/favicon.ico', (req, res) => res.status(204).end());

// Cleanup sessions
setInterval(() => {
  const now = new Date();
  const expired = [];
  sessions.forEach((s, id) => {
    if (now - s.lastActivity > 24 * 60 * 60 * 1000) expired.push(id);
  });
  expired.forEach(id => sessions.delete(id));
  if (expired.length) console.log(`🧹 Cleaned ${expired.length} expired sessions`);
}, 60 * 60 * 1000);

// Error handling
app.use((err, req, res, next) => {
  console.error('❗ Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.use('*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🐂 USF Chatbot Server (LLM-Enhanced with Dynamic Buttons) running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
  console.log(`💬 Chat endpoint: http://localhost:${PORT}/api/chat`);
  console.log(`🧠 AI Mode: Dynamic LLM Processing with Intelligent Button Suggestions`);
  
  // Test Azure connection only if environment variables are available
  if (process.env.AZURE_OPENAI_API_KEY && process.env.AZURE_OPENAI_ENDPOINT && process.env.AZURE_OPENAI_DEPLOYMENT_NAME) {
    testAzureConnection();
  } else {
    console.log('⚠️ Azure OpenAI environment variables not configured - AI features will be limited');
  }
});