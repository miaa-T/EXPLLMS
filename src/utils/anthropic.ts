
// Utility to call the /api/chat endpoint for persona-based and direct Anthropic calls
export async function callAnthropic({ messages, config }: { messages: any[]; config: { apiKey: string; provider: string } }) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ messages, config }),
  });
  if (!res.ok) throw new Error('Anthropic API error');
  const data = await res.json();
  return data;
}

// Utility to extract agent/member and task definition from user input using LLM
export async function extractTaskAssignment({ message, config }: { message: string; config: { apiKey: string; provider: string } }) {
  const prompt = `Extract the agent/member and task definition from this instruction: "${message}". Respond in JSON: { "assignedTo": "<agent_id>", "title": "<task_title>", "description": "<task_description>" }`;
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ sender: 'user', content: prompt }], config }),
  });
  if (!res.ok) throw new Error('Anthropic API error');
  const data = await res.json();
  // Try to parse JSON from LLM response
  try {
    const match = data.responses[0].content.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
  } catch {}
  return null;
}
