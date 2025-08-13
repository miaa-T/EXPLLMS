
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
  const prompt = `Extract the agent/member and task definition from this instruction: "${message}". 
  
  Available agents and their IDs:
  - Frontend Developer: "frontend-dev"
  - Backend Developer: "backend-dev" 
  - Architect: "architect"
  - Tester: "tester"
  
  Respond in JSON format with the exact agent ID: { "assignedTo": "<agent_id>", "title": "<task_title>", "description": "<task_description>" }
  
  Use the exact agent IDs listed above, not display names.`;
  
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ sender: 'user', content: prompt }], config }),
  });
  if (!res.ok) throw new Error('Anthropic API error');
  const data = await res.json();
  
  console.log('[anthropic] Task assignment extraction response:', data);
  
  // Try to parse JSON from LLM response
  try {
    const match = data.responses[0].content.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      console.log('[anthropic] Parsed task assignment:', parsed);
      
      // Map display names to correct IDs if needed
      const agentMapping: { [key: string]: string } = {
        'Frontend Developer': 'frontend-dev',
        'Backend Developer': 'backend-dev',
        'Architect': 'architect',
        'Tester': 'tester',
        'frontend': 'frontend-dev',
        'backend': 'backend-dev',
        'tester': 'tester',
        'architect': 'architect'
      };
      
      if (parsed.assignedTo && agentMapping[parsed.assignedTo]) {
        parsed.assignedTo = agentMapping[parsed.assignedTo];
        console.log('[anthropic] Mapped agent ID to:', parsed.assignedTo);
      }
      
      return parsed;
    }
  } catch (e) {
    console.log('[anthropic] Failed to parse task assignment JSON:', e);
  }
  return null;
}
