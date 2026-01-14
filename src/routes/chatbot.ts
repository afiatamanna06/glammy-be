import { Router } from "express";
import { ok, badRequest } from "../lib/responses";
import { db } from "../db/drizzle";
import { products as tProducts, orders as tOrders } from "../db/schema";
import { eq, ilike } from "drizzle-orm";
import OpenAI from 'openai';
import { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import dotenv from 'dotenv';

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const chatbot = Router();

// Store sessions in memory (in production, use Redis or database)
interface ChatMessage {
  type: 'user' | 'bot';
  text: string;
  timestamp: Date;
  suggestedActions?: string[];
}

interface ChatSession {
  id: string;
  created: Date;
  messages: ChatMessage[];
  userInfo: {};
  ticket: any;
  status: string;
}

const sessions = new Map<string, ChatSession>();

// Generate unique session ID
function generateSessionId(): string {
  return 'session_' + Math.random().toString(36).substring(2, 15);
}

// Get or create session
function getSession(sessionId: string): ChatSession {
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, {
      id: sessionId,
      created: new Date(),
      messages: [],
      userInfo: {},
      ticket: null,
      status: 'active'
    });
  }
  return sessions.get(sessionId)!;
}

// Customer service knowledge base
const knowledgeBase = {
  faq: {
    'return policy': "We offer a 30-day return policy for all items in original condition. Returns are free and refunds are processed within 5-7 business days.",
    'shipping': "Standard shipping takes 3-5 business days, express shipping takes 1-2 business days. Free shipping on orders over $75.",
    'size guide': "Please check our size guide on each product page. If between sizes, we recommend sizing up for comfort.",
    'payment': "We accept all major credit cards, PayPal, Apple Pay, and Google Pay. All payments are secure and encrypted.",
    'discount': "Sign up for our newsletter to get 10% off your first order. Students get 15% off with valid ID.",
    'order status': "You can check your order status by logging into your account or using your order number and email on our tracking page.",
    'contact': "You can reach our customer service team via email at support@glam.com or live chat here. We're available 24/7!"
  },
  
  greetings: [
    "Hello! Welcome to Glam Customer Service. I'm here to help with orders, returns, sizing, and any fashion questions!",
    "Hi there! How can I assist you today with your Glam experience?",
    "Welcome to Glam! I'm your personal fashion assistant. What can I help you with?"
  ],
  
  closing: [
    "Is there anything else I can help you with today?",
    "Thanks for chatting with Glam! Have a stylish day!",
    "Feel free to reach out anytime. We're here to help!"
  ]
};

// Main chat endpoint
chatbot.post("/query", async (req, res) => {
  const { query, sessionId, userEmail } = req.body;

  if (!query || typeof query !== 'string') {
    return badRequest(res, "Query is required");
  }

  const session = getSession(sessionId || generateSessionId());
  const lowerQuery = query.toLowerCase();

  // Add user message to session
  session.messages.push({
    type: 'user',
    text: query,
    timestamp: new Date()
  });

  let response: {
    text: string;
    type: string;
    sessionId: any;
    suggestedActions: string[];
    context: {};
    conversationHistory?: any[];
    sessionInfo?: any;
  } = {
    text: "I'm here to help!",
    type: 'text',
    sessionId: session.id,
    suggestedActions: [],
    context: {}
  };

  // Prepare messages for OpenAI, including system prompt and conversation history
  const messages: ChatCompletionMessageParam[] = [
    {
      role: "system",
      content: `You are a helpful customer service assistant for Glam, an e-commerce store specializing in fashion and beauty products. Your goal is to assist users with their queries related to orders, products, returns, shipping, sizing, and general fashion/beauty advice. Be polite, concise, and always try to resolve the user's issue or provide relevant information. If a query is complex or requires personal account access, suggest escalating to a human agent. Current date: ${new Date().toLocaleDateString()}`,
    },
    ...(session.messages as ChatMessage[]).map(msg => ({
      role: msg.type === 'user' ? 'user' : 'assistant',
      content: msg.text
    }) as ChatCompletionMessageParam)
  ];

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo", // Or a more advanced model like "gpt-4"
      messages: messages,
      max_tokens: 150,
      temperature: 0.7,
    });

    const llmResponse = completion.choices[0].message.content;
    response.text = llmResponse || "I'm sorry, I couldn't generate a response at this time.";

    // Intent detection (can be refined with LLM function calling in a more advanced setup)
    const intents = {
      greeting: /\b(hello|hi|hey|welcome)\b/i,
      orderTracking: /\b(order|track|tracking|where.*order)\b/i,
      returns: /\b(return|refund|exchange|send.*back)\b/i,
      sizing: /\b(size|sizing|fit|measurement)\b/i,
      shipping: /\b(shipping|delivery|when.*arrive)\b/i,
      discount: /\b(discount|coupon|promo|sale)\b/i,
      complaint: /\b(problem|issue|complaint|wrong|broken|damaged)\b/i,
      productInfo: /\b(product|item|available|stock)\b/i,
      goodbye: /\b(bye|goodbye|thanks|thank.*you)\b/i,
      human: /\b(human|agent|representative|real.*person)\b/i
    };

    // Simple intent handling based on LLM response or original query
    if (intents.orderTracking.test(lowerQuery) || llmResponse?.toLowerCase().includes('order status')) {
      const orderMatch = query.match(/\b[A-Z0-9]{8,}\b/i);
      if (orderMatch) {
        const orders = await db.select().from(tOrders).where(eq(tOrders.id, parseInt(orderMatch[0])));
        if (orders.length > 0) {
          response.text = `Order #${orderMatch[0]} status: ${orders[0].status}. Expected delivery: 3-5 business days from order date.`;
        } else {
          response.text = `I couldn't find order #${orderMatch[0]}. Please provide your order number and email for tracking.`;
        }
      } else {
        response.text = "I can help you track your order! Please provide your order number or email address used for the order.";
      }
      response.suggestedActions = ['Enter Order Number', 'Email Lookup'];
    } else if (intents.returns.test(lowerQuery) || llmResponse?.toLowerCase().includes('return policy')) {
      response.text = knowledgeBase.faq['return policy'];
      response.suggestedActions = ['Start Return', 'Print Return Label', 'Check Refund Status'];
    } else if (intents.sizing.test(lowerQuery) || llmResponse?.toLowerCase().includes('size guide')) {
      response.text = knowledgeBase.faq['size guide'];
      response.suggestedActions = ['View Size Chart', 'Contact Stylist', 'Measure Guide'];
    } else if (intents.shipping.test(lowerQuery) || llmResponse?.toLowerCase().includes('shipping')) {
      response.text = knowledgeBase.faq['shipping'];
      response.suggestedActions = ['Track Package', 'Change Address', 'Express Shipping'];
    } else if (intents.discount.test(lowerQuery) || llmResponse?.toLowerCase().includes('discount')) {
      response.text = knowledgeBase.faq['discount'];
      response.suggestedActions = ['Apply Student Discount', 'Newsletter Signup', 'Current Promotions'];
    } else if (intents.productInfo.test(lowerQuery) || llmResponse?.toLowerCase().includes('product')) {
      const productMatch = query.match(/\b(?:dress|jeans|top|shoes|bag|accessory)\b/i);
      if (productMatch) {
        const products = await db.select().from(tProducts).where(ilike(tProducts.title, `%${productMatch[0]}%`));
        response.text = `We have ${products.length} ${productMatch[0]}(s) available. Would you like to see them?`;
      } else {
        response.text = "I can help you find specific products! What are you looking for? (dresses, jeans, shoes, etc.)";
      }
      response.suggestedActions = ['Browse All', 'New Arrivals', 'Sale Items'];
    } else if (intents.complaint.test(lowerQuery) || llmResponse?.toLowerCase().includes('issue') || llmResponse?.toLowerCase().includes('problem')) {
      response.text = "I'm sorry to hear you're having an issue. Let me help resolve this for you right away.";
      response.suggestedActions = ['Report Problem', 'Request Refund', 'Exchange Item', 'Speak to Agent'];
      session.ticket = {
        issue: query,
        priority: 'medium',
        created: new Date()
      };
    } else if (intents.human.test(lowerQuery) || llmResponse?.toLowerCase().includes('human agent')) {
      response.text = "I'll connect you with a human agent right away. Please hold while I transfer you...";
      session.status = 'escalated';
      session.ticket = {
        issue: query,
        priority: 'high',
        created: new Date(),
        type: 'escalation'
      };
    } else if (intents.goodbye.test(lowerQuery) || llmResponse?.toLowerCase().includes('goodbye')) {
      response.text = knowledgeBase.closing[Math.floor(Math.random() * knowledgeBase.closing.length)];
      response.suggestedActions = ['Rate Service', 'Feedback', 'Contact Later'];
    } else if (intents.greeting.test(lowerQuery) || llmResponse?.toLowerCase().includes('hello')) {
      response.text = knowledgeBase.greetings[Math.floor(Math.random() * knowledgeBase.greetings.length)];
      response.suggestedActions = ['Track Order', 'Return Item', 'Size Guide', 'Contact Support'];
    } else {
      // Fallback to general knowledge base or default response
      let foundInFaq = false;
      for (const [key, value] of Object.entries(knowledgeBase.faq)) {
        if (lowerQuery.includes(key) || llmResponse?.toLowerCase().includes(key)) {
          response.text = value;
          foundInFaq = true;
          break;
        }
      }
      if (!foundInFaq) {
        response.text = llmResponse || "I'm here to help with orders, returns, sizing, and any Glam-related questions! What can I assist you with today?";
        response.suggestedActions = ['Track Order', 'Start Return', 'Size Guide', 'Browse Products', 'Contact Support'];
      }
    }

  } catch (error) {
    console.error("OpenAI API error:", error);
    response.text = "I'm sorry, I'm having trouble connecting to my knowledge base right now. Please try again later.";
    response.suggestedActions = ['Contact Support'];
  }

  // Add bot response to session
  session.messages.push({
    type: 'bot',
    text: response.text,
    suggestedActions: response.suggestedActions,
    timestamp: new Date()
  });

  // Include conversation history
  response.conversationHistory = session.messages.slice(-10); // Last 10 messages
  response.sessionInfo = {
    id: session.id,
    status: session.status,
    hasTicket: !!session.ticket,
    messageCount: session.messages.length
  };

  return ok(res, response);
});

// Get conversation history
chatbot.get("/history/:sessionId", async (req, res) => {
  const { sessionId } = req.params;
  const session = sessions.get(sessionId);
  
  if (!session) {
    return badRequest(res, "Session not found");
  }

  return ok(res, {
    messages: session.messages,
    sessionInfo: {
      id: session.id,
      status: session.status,
      ticket: session.ticket
    }
  });
});

// Clear session
chatbot.delete("/session/:sessionId", async (req, res) => {
  const { sessionId } = req.params;
  sessions.delete(sessionId);
  return ok(res, { message: "Session cleared" });
});

// Get session info
chatbot.get("/session/:sessionId", async (req, res) => {
  const { sessionId } = req.params;
  const session = sessions.get(sessionId);
  
  if (!session) {
    return badRequest(res, "Session not found");
  }

  return ok(res, {
    id: session.id,
    created: session.created,
    status: session.status,
    messageCount: session.messages.length,
    hasTicket: !!session.ticket,
    ticket: session.ticket
  });
});

export default chatbot;