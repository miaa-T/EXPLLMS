// Utility to make Anthropic API calls
export async function callAnthropic({ messages, config }) {
  console.log('[anthropic] callAnthropic called with:', {
    messagesCount: messages.length,
    provider: config.provider,
    hasApiKey: !!config.apiKey
  });

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01',
        'x-api-key': config.apiKey,
        'Authorization': `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: 'claude-3-haiku-20240307',
        max_tokens: 4000,
        messages: messages.map(msg => ({
          role: msg.role === 'user' ? 'user' : 'assistant',
          content: msg.content
        }))
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('[Anthropic] API error:', {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        body: errorData
      });
      if (response.status === 529) throw new Error('Anthropic API is overloaded. Please try again.');
      throw new Error(`Anthropic API error: ${response.status} - ${errorData}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('[anthropic] API call failed:', error);
    throw error;
  }
}
