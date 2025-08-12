import React, { useState } from 'react';


export function ApiKeyModal({ onSave }: { onSave: (provider: string, key: string) => void }) {
  const [provider, setProvider] = useState('anthropic');
  const [key, setKey] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<null | { success: boolean; message: string }>(null);

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      let res, data;
      if (provider === 'anthropic') {
        res = await fetch('/api/test/anthropic', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiKey: key })
        });
        data = await res.json();
      } else if (provider === 'openrouter' || provider === 'openai') {
        // OpenRouter/OpenAI: do a simple test call to their API endpoint
        res = await fetch('https://openrouter.ai/api/v1/models', {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${key}` }
        });
        data = await res.json();
      }
      if (res.ok) {
        setTestResult({ success: true, message: provider === 'anthropic' ? (data.content || 'API key is valid!') : 'API key is valid!' });
      } else {
        setTestResult({ success: false, message: data.error?.message || data.error || 'API key test failed.' });
      }
    } catch (err) {
      setTestResult({ success: false, message: 'Network error.' });
    }
    setTesting(false);
  };

  const handleSave = () => {
    if (key && testResult?.success) {
      localStorage.setItem('llmProvider', provider);
      localStorage.setItem('llmApiKey', key);
      onSave(provider, key);
    }
  };

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-blue-100 via-white to-purple-100 flex items-center justify-center z-50 animate-fadein">
      <div className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md border border-blue-200 relative">
        <div className="flex flex-col items-center mb-4">
          <div className="bg-gradient-to-tr from-blue-500 to-purple-500 rounded-full p-3 mb-2 shadow-lg">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="24" height="24" rx="12" fill="#fff"/>
              <path d="M7 12c0-2.761 2.239-5 5-5s5 2.239 5 5-2.239 5-5 5-5-2.239-5-5zm5-7C6.477 5 2 9.477 2 15c0 2.21 1.79 4 4 4h12c2.21 0 4-1.79 4-4 0-5.523-4.477-10-10-10z" fill="#6366f1"/>
            </svg>
          </div>
          <h2 className="text-2xl font-extrabold text-gray-900 mb-1 tracking-tight">Welcome to Experimentation</h2>
          <p className="text-gray-500 text-sm mb-2 text-center">Select your <span className="font-semibold text-blue-600">LLM Provider</span> and enter the API Key.<br/>Your key is stored locally and never shared.</p>
        </div>
        <select
          className="border-2 border-blue-200 focus:border-blue-500 transition p-2 w-full rounded-lg mb-3 text-lg bg-blue-50 focus:bg-white outline-none"
          value={provider}
          onChange={e => {
            setProvider(e.target.value);
            setTestResult(null);
          }}
        >
          <option value="anthropic">Anthropic</option>
          <option value="openrouter">OpenRouter</option>
          <option value="openai">OpenAI-compatible</option>
        </select>
        <input
          type="text"
          className="border-2 border-blue-200 focus:border-blue-500 transition p-3 w-full rounded-lg mb-3 text-lg font-mono bg-blue-50 focus:bg-white outline-none"
          value={key}
          onChange={e => {
            setKey(e.target.value);
            setTestResult(null);
          }}
          placeholder={provider === 'anthropic' ? 'sk-ant-...' : 'API Key...'}
          autoFocus
        />
        <div className="flex gap-2 mb-4">
          <button
            className="bg-gradient-to-tr from-blue-500 to-purple-500 text-white px-4 py-2 rounded-lg font-semibold shadow disabled:opacity-50 transition"
            onClick={handleTest}
            disabled={testing || !key}
          >
            {testing ? (
              <span className="flex items-center gap-2"><span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full"></span>Testing...</span>
            ) : 'Test API Key'}
          </button>
          <button
            className={`bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold shadow disabled:opacity-50 transition ${!testResult?.success ? 'opacity-50 cursor-not-allowed' : ''}`}
            onClick={handleSave}
            disabled={!testResult?.success}
          >
            Save & Continue
          </button>
        </div>
        {testResult && (
          <div className={`text-sm text-center font-medium ${testResult.success ? 'text-green-600' : 'text-red-600'}`}>{testResult.message}</div>
        )}
        <div className="absolute bottom-2 right-4 text-xs text-gray-300 select-none">LLMsChat Experimentation</div>
      </div>
    </div>
  );
}
