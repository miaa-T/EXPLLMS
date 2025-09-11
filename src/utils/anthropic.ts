
// Utility to call the /api/chat endpoint for persona-based and direct Anthropic calls
export async function callAnthropic({ messages, config }: { messages: any[]; config: { apiKey: string; provider: string } }) {
  console.log('[anthropic] callAnthropic called with:', {
    messagesCount: messages.length,
    provider: config.provider,
    hasApiKey: !!config.apiKey
  });
  
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ messages, config }),
  });
  
  console.log('[anthropic] API response status:', res.status);
  
  if (!res.ok) throw new Error('Anthropic API error');
  const data = await res.json();
  
  console.log('[anthropic] API response data:', {
    hasResponses: !!data.responses,
    responsesLength: data.responses?.length || 0
  });
  
  return data;
}

// Utility to extract agent/member and task definition from user input using LLM
export async function extractTaskAssignment({ message, config }: { message: string; config: { apiKey: string; provider: string } }) {
  console.log('[anthropic] extractTaskAssignment called with message:', message);
  
  const prompt = `You are a task assignment analyzer. Analyze this user message and determine if it's requesting to create a task or implement functionality: "${message}"
  
  Available agents and their IDs:
  - Frontend Developer: "frontend-dev"
  - Backend Developer: "backend-dev" 
  - Architect: "architect"
  - Tester: "tester"
  
  IMPORTANT: Only create a task if the message is clearly requesting to:
  - Create, build, implement, or add something
  - Fix, improve, or enhance functionality
  - Design or architect something
  - Test or validate something
  
  If it's just a general question, greeting, or comment, respond with: { "assignedTo": null }
  
  Agent assignment rules:
  - UI, forms, components, styling, user interface → "frontend-dev"
  - API, database, server logic, backend functionality → "backend-dev"
  - Code structure, architecture, design patterns, MVC, file organization, project restructuring → "architect"
  - Testing, validation, error handling, quality → "tester"
  
  For file creation tasks, extract meaningful file names:
  - "login screen" → login.js or loginScreen.js
  - "user profile component" → userProfile.jsx
  - "counter model" → counterModel.js
  - "authentication module" → auth.js
  
  Respond ONLY in this JSON format:
  { "assignedTo": "<agent_id>", "title": "<concise_task_title>", "description": "<detailed_task_description>", "suggestedFileName": "<meaningful_file_name>" }
  
  Examples:
  - "Create a login form" → { "assignedTo": "frontend-dev", "title": "Create Login Form", "description": "Implement a user login form with email and password fields, validation, and submit functionality", "suggestedFileName": "loginForm.jsx" }
  - "Add error handling" → { "assignedTo": "tester", "title": "Add Error Handling", "description": "Implement comprehensive error handling and validation throughout the application", "suggestedFileName": null }
  - "I want a counter model" → { "assignedTo": "backend-dev", "title": "Create Counter Model", "description": "Create a counter model class with increment, decrement, and state management functionality", "suggestedFileName": "counterModel.js" }
  - "How are you?" → { "assignedTo": null }`;
  
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ sender: 'user', content: prompt }], config }),
  });
  
  if (!res.ok) throw new Error('Anthropic API error');
  const data = await res.json();
  
  console.log('[anthropic] Raw task assignment response:', data);
  
  // Try to parse JSON from LLM response
  try {
    let responseContent = '';
    
    // Handle different response formats
    if (data.responses && Array.isArray(data.responses) && data.responses.length > 0) {
      responseContent = data.responses[0].content;
    } else if (data.content) {
      responseContent = data.content;
    } else {
      console.log('[anthropic] No valid response content found');
      return null;
    }
    
    console.log('[anthropic] Response content:', responseContent);
    
    // Extract JSON from response
    const match = responseContent.match(/\{[\s\S]*?\}/);
    if (match) {
      // Sanitize JSON string to remove control characters
      let safeJson = match[0].replace(/[\r\n\t\b\f]/g, ' ');
      try {
        const parsed = JSON.parse(safeJson);
        console.log('[anthropic] Parsed JSON:', parsed);
        // Check if the response indicates no task should be created
        if (!parsed.assignedTo || parsed.assignedTo === 'null' || parsed.assignedTo === null) {
          console.log('[anthropic] No task assignment detected');
          return null;
        }
        return parsed;
      } catch (err) {
        console.error('[anthropic] Failed to parse sanitized JSON:', err, safeJson);
        return null;
      }
      
      // Check if the response indicates no task should be created
      if (!parsed.assignedTo || parsed.assignedTo === 'null' || parsed.assignedTo === null) {
        console.log('[anthropic] No task assignment detected');
        return null;
      }
      
      // Validate that we have required fields
      if (!parsed.title || !parsed.description) {
        console.log('[anthropic] Missing required fields (title or description)');
        return null;
      }
      
      console.log('[anthropic] Valid task assignment extracted:', parsed);
      return parsed;
    } else {
      console.log('[anthropic] No JSON found in response');
    }
  } catch (e) {
    console.log('[anthropic] Failed to parse task assignment JSON:', e);
  }
  
  console.log('[anthropic] Task assignment extraction failed');
  return null;
}
