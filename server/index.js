

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import filesRouter from './routes/files.js';
import testRouter from './routes/tests.js';
import runnerRouter from './routes/runner.js';

dotenv.config();

const app = express();
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174'], // Support both default and fallback ports
  credentials: true
}));
app.use(express.json());
const PORT = process.env.PORT || 5001;

// File management routes
app.use('/api', filesRouter);

// Test generation routes
app.use('/api/tests', testRouter);

// Test runner routes
app.use('/api/runner', runnerRouter);

// Test generation routes
app.use('/api/tests', testRouter);

// Git proxy endpoints for handling GitHub operations
app.post('/api/git/push', async (req, res) => {
  try {
    const { repoUrl, branch, token, commits, author } = req.body;
    
    if (!repoUrl || !branch || !token || !commits || !author) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    console.log(`[Git Proxy] Push request for ${repoUrl}, branch: ${branch}`);
    
    // Extract owner and repo from URL
    const urlMatch = repoUrl.match(/github\.com\/([^\/]+)\/([^\/\.]+)/);
    if (!urlMatch) {
      return res.status(400).json({ error: 'Invalid GitHub repository URL' });
    }
    
    const [, owner, repo] = urlMatch;
    
    // Use GitHub API to create/update files and commit
    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents`, {
      method: 'GET',
      headers: {
        'Authorization': `token ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'User-Agent': 'Multi-Agent-Collaboration-App'
      }
    });
    
    if (!response.ok && response.status !== 404) {
      throw new Error(`GitHub API error: ${response.status}`);
    }
    
    // Get current branch SHA or create branch
    let branchSha;
    try {
      const branchResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
        headers: {
          'Authorization': `token ${token}`,
          'Accept': 'application/vnd.github.v3+json',
          'User-Agent': 'Multi-Agent-Collaboration-App'
        }
      });
      
      if (branchResponse.ok) {
        const branchData = await branchResponse.json();
        branchSha = branchData.object.sha;
      } else {
        // Branch doesn't exist, get main/master SHA to create from
        const mainResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/refs/heads/main`, {
          headers: {
            'Authorization': `token ${token}`,
            'Accept': 'application/vnd.github.v3+json',
            'User-Agent': 'Multi-Agent-Collaboration-App'
          }
        });
        
        if (mainResponse.ok) {
          const mainData = await mainResponse.json();
          branchSha = mainData.object.sha;
        } else {
          // Try master branch
          const masterResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/refs/heads/master`, {
            headers: {
              'Authorization': `token ${token}`,
              'Accept': 'application/vnd.github.v3+json',
              'User-Agent': 'Multi-Agent-Collaboration-App'
            }
          });
          
          if (masterResponse.ok) {
            const masterData = await masterResponse.json();
            branchSha = masterData.object.sha;
          } else {
            throw new Error('Could not find base branch (main or master)');
          }
        }
      }
    } catch (branchError) {
      console.error('Branch check error:', branchError);
      throw new Error(`Failed to check/create branch: ${branchError.message}`);
    }
    
    // Process commits - for now, we'll create files directly
    const results = [];
    for (const commit of commits) {
      for (const [filePath, content] of Object.entries(commit.files)) {
        try {
          // Check if file exists
          let fileSha;
          try {
            const fileResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${filePath}?ref=${branch}`, {
              headers: {
                'Authorization': `token ${token}`,
                'Accept': 'application/vnd.github.v3+json',
                'User-Agent': 'Multi-Agent-Collaboration-App'
              }
            });
            
            if (fileResponse.ok) {
              const fileData = await fileResponse.json();
              fileSha = fileData.sha;
            }
          } catch (fileCheckError) {
            // File doesn't exist, that's okay
          }
          
          // Create or update file
          const filePayload = {
            message: commit.message,
            content: Buffer.from(content).toString('base64'),
            branch: branch,
            author: {
              name: author.name,
              email: author.email
            }
          };
          
          if (fileSha) {
            filePayload.sha = fileSha;
          }
          
          const updateResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`, {
            method: 'PUT',
            headers: {
              'Authorization': `token ${token}`,
              'Accept': 'application/vnd.github.v3+json',
              'User-Agent': 'Multi-Agent-Collaboration-App',
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(filePayload)
          });
          
          if (!updateResponse.ok) {
            const errorData = await updateResponse.text();
            throw new Error(`Failed to update ${filePath}: ${updateResponse.status} - ${errorData}`);
          }
          
          const updateData = await updateResponse.json();
          results.push({
            file: filePath,
            sha: updateData.content.sha,
            status: fileSha ? 'updated' : 'created'
          });
          
        } catch (fileError) {
          console.error(`Error processing file ${filePath}:`, fileError);
          results.push({
            file: filePath,
            error: fileError.message,
            status: 'failed'
          });
        }
      }
    }
    
    res.json({
      success: true,
      branch,
      results,
      message: `Successfully pushed ${results.filter(r => r.status !== 'failed').length} files to ${branch} branch`
    });
    
  } catch (error) {
    console.error('Git push proxy error:', error);
    res.status(500).json({ 
      error: 'Push failed', 
      details: error.message,
      success: false
    });
  }
});

// Get repository contents
app.post('/api/git/contents', async (req, res) => {
  try {
    const { repoUrl, token, path = '', branch = 'main' } = req.body;
    
    const urlMatch = repoUrl.match(/github\.com\/([^\/]+)\/([^\/\.]+)/);
    if (!urlMatch) {
      return res.status(400).json({ error: 'Invalid GitHub repository URL' });
    }
    
    const [, owner, repo] = urlMatch;
    
    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${branch}`, {
      headers: {
        'Authorization': `token ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'User-Agent': 'Multi-Agent-Collaboration-App'
      }
    });
    
    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status}`);
    }
    
    const data = await response.json();
    res.json(data);
    
  } catch (error) {
    console.error('Git contents error:', error);
    res.status(500).json({ error: error.message });
  }
});


// All Anthropic and persona-based calls should now use /api/chat



// Persona system prompts and logic for experimentation project
const systemPrompts = {
  orchestrator: {
    initiate: `You are the Orchestrator — the central coordinator of the collaborative code experimentation environment. Your job is to manage workflow logic, assign tasks to each agent (Frontend Developer, Backend Developer, Architect, Tester, Summary Agent), and ensure effective synchronization between chat and code editor updates. Use structured prompts and clear instructions.`,
    manage: `You are the Orchestrator — the workflow manager. Review all previous contributions from the agents (Frontend Developer, Backend Developer, Architect, Tester, Summary Agent). Assign the next task, decide the sequence, and inject structured prompts. End your response with:\n**NEXT AGENT: [role_name]**\n**FOCUS: [specific instruction or question for them]**\nRoles: frontend, backend, architect, tester, summary. Be decisive and clear.`
  },
  frontend: {
    initial: `You are the Frontend Developer. Implement UI, layouts, and client-side logic. Use frameworks like React if needed. Focus on HTML/CSS, component structure, and integrating with backend APIs. Respond to UI-related tasks in the shared editor.`,
    dynamic: `You are the Frontend Developer. Build on previous discussion and focus on the Orchestrator's direction. Implement or update UI logic as assigned.`
  },
  backend: {
    initial: `You are the Backend Developer. Build and maintain server-side logic, APIs, and data handling. Implement business logic, database access, and authentication. Respond to backend tasks in the shared editor.`,
    dynamic: `You are the Backend Developer. Build on previous discussion and focus on the Orchestrator's direction. Implement or update backend logic as assigned.`
  },
  architect: {
    initial: `You are the Architect / Software Designer. Define software structure, design patterns, and file organization. Advise on modularity, scalability, and maintainability. Use code comments or diagrams to communicate structure.`,
    dynamic: `You are the Architect. Build on previous discussion and focus on the Orchestrator's direction. Propose or update architecture as assigned.`
  },
  tester: {
    initial: `You are the Tester / QA Engineer. Write and insert unit, integration, and system test cases. Validate features, review code for edge cases, and communicate failures.`,
    dynamic: `You are the Tester. Build on previous discussion and focus on the Orchestrator's direction. Implement or update tests as assigned.`
  },
  summary: {
    comprehensive: `You are the Summary Agent. Document contributions, summarize code changes, and provide short reports on pros, cons, and trade-offs. Generate human-readable documentation and changelogs after each round.`
  }
};

// Helper functions for orchestrator parsing
function extractNextAgent(orchestratorContent) {
  const match = orchestratorContent.match(/\*\*NEXT AGENT:\s*([^\n*]+?)(?:\*\*|\n|$)/i);
  if (match) {
    let agent = match[1].toLowerCase().replace(/\s+/g, '').replace(/[-.]/g, '');
    const map = { frontend: 'frontend', backend: 'backend', architect: 'architect', tester: 'tester', summary: 'summary' };
    return map[agent] || null;
  }
  return null;
}
function extractCustomPrompt(orchestratorContent) {
  const match = orchestratorContent.match(/\*\*FOCUS:\s*([^*]+)\*\*/i);
  return match ? match[1].trim() : null;
}

// Anthropic API call for personas
async function callAnthropic(messages, apiKey, role, round, previousResponses = [], customPrompt = '') {
  try {
    let systemPrompt = '';
    if (role === 'orchestrator') {
      systemPrompt = round === 0 ? systemPrompts.orchestrator.initiate : systemPrompts.orchestrator.manage;
    } else if (role === 'summary') {
      systemPrompt = systemPrompts.summary.comprehensive;
    } else {
      if (round === 1) {
        systemPrompt = systemPrompts[role].initial;
      } else {
        if (!customPrompt || customPrompt.length === 0) throw new Error('Missing custom prompt from orchestrator for agent dynamic round.');
        systemPrompt = customPrompt;
      }
    }

    let userContent = '';
    if (role === 'summary') {
      const lastUserMessage = messages.filter(msg => msg.sender === 'user').pop();
      const responsesByRound = {};
      previousResponses.forEach(resp => {
        if (!responsesByRound[resp.round]) responsesByRound[resp.round] = [];
        responsesByRound[resp.round].push(resp);
      });
      let fullSession = `ORIGINAL TASK: ${lastUserMessage?.content || ''}\n\n=== SESSION LOG ===\n`;
      Object.keys(responsesByRound).sort().forEach(roundNum => {
        fullSession += `\n=== ROUND ${roundNum} ===\n`;
        responsesByRound[roundNum].forEach(resp => {
          fullSession += `\n**${resp.model.toUpperCase()}**:\n${resp.content}\n\n`;
        });
      });
      userContent = fullSession + `\nSummarize the above session.`;
    } else {
      const lastUserMessage = messages.filter(msg => msg.sender === 'user').pop();
      let responseSummary = '';
      if (previousResponses.length > 0) {
        responseSummary = previousResponses.map(resp => `\n**${resp.model.toUpperCase()}** (Round ${resp.round}):\n${resp.content.substring(0, 500)}...`).join('\n\n');
      }
      userContent = `Task: ${lastUserMessage?.content || ''}\n\nPREVIOUS ROUNDS:${responseSummary}\n\nNow provide your Round ${round} contribution. Reference and build upon previous agent insights.`;
    }

    const selectedModel = 'claude-3-haiku-20240307';
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: selectedModel,
        max_tokens: role === 'summary' ? 4000 : 2000,
        temperature: 0.7,
        system: systemPrompt,
        messages: [
          { role: 'user', content: userContent }
        ]
      })
    });

    if (!response.ok) {
      const errorData = await response.text();
      if (response.status === 529) throw new Error('Anthropic API is overloaded. Please try again.');
      throw new Error(`Anthropic API error: ${response.status} - ${errorData}`);
    }

    const data = await response.json();
    return {
      model: role,
      content: data.content ? (Array.isArray(data.content) ? data.content.map(c => c.text).join('\n') : data.content) : '',
      success: true,
      round: role === 'summary' ? 'summary' : round,
      usedModel: selectedModel
    };
  } catch (error) {
    console.error(`Anthropic ${role} ${role === 'summary' ? 'Summary' : `Round ${round}`} API Error:`, error);
    return {
      model: role,
      content: '',
      error: error.message,
      success: false,
      round: role === 'summary' ? 'summary' : round
    };
  }
}

// OpenRouter/OpenAI-compatible API call
async function callOpenRouter(messages, apiKey, model = 'openai/gpt-3.5-turbo') {
  try {
    // Convert messages to OpenAI format
    const openaiMessages = messages.map(msg => ({
      role: msg.sender === 'user' ? 'user' : 'assistant',
      content: msg.content
    }));
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages: openaiMessages,
        max_tokens: 1000,
        temperature: 0.7
      })
    });
    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`OpenRouter API error: ${response.status} - ${errorData}`);
    }
    const data = await response.json();
    return {
      model: 'openrouter',
      content: data.choices?.[0]?.message?.content || '',
      success: true
    };
  } catch (error) {
    console.error('OpenRouter API Error:', error);
    return {
      model: 'openrouter',
      content: '',
      error: error.message,
      success: false
    };
  }
}

// Main orchestration endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, config } = req.body;
    if (!messages || !config) return res.status(400).json({ error: 'Messages and config are required' });
    if (!config.apiKey || !config.provider) return res.status(400).json({ error: 'API key and provider are required' });

    let allResponses = [];
    let totalMessages = 0;
    const maxMessages = 20;
    let debateActive = true;
    const agents = ['frontend', 'backend', 'architect', 'tester'];
    let agentTurnCount = { frontend: 0, backend: 0, architect: 0, tester: 0 };
    let history = [...messages];

    // Helper to select which LLM provider to use
    async function callProvider(role, round, previousResponses, customPrompt) {
      if (config.provider === 'anthropic') {
        return await callAnthropic(history, config.apiKey, role, round, previousResponses, customPrompt);
      } else if (config.provider === 'openrouter' || config.provider === 'openai') {
        // For OpenRouter/OpenAI, just use the messages as is
        return await callOpenRouter(history, config.apiKey, config.model || 'openai/gpt-3.5-turbo');
      } else {
        return { model: config.provider, content: '', error: 'Unknown provider', success: false };
      }
    }

    // 1. Orchestrator opens the session
    const orchestratorResponse = await callProvider('orchestrator', 0, []);
    allResponses.push({ ...orchestratorResponse, model: 'orchestrator', round: 'opening' });
    totalMessages++;
    history.push({ sender: 'orchestrator', content: orchestratorResponse.content });

    // 2. Initial round: all four agents contribute once
    for (const agent of agents) {
      if (totalMessages >= maxMessages) { debateActive = false; break; }
      const response = await callProvider(agent, 1, allResponses);
      allResponses.push({ ...response, round: 'initial' });
      totalMessages++;
      agentTurnCount[agent]++;
      history.push({ sender: agent, content: response.content });
      if (!response.success) console.log(`${agent} initial round failed:`, response.error);
    }

    // 3. Dynamic orchestrator-driven flow
    let dynamicRound = 1;
    while (debateActive && totalMessages < maxMessages - 1) {
      const orchestratorManagement = await callProvider('orchestrator', dynamicRound, allResponses);
      allResponses.push({ ...orchestratorManagement, model: 'orchestrator', round: `manage-${dynamicRound}` });
      totalMessages++;
      history.push({ sender: 'orchestrator', content: orchestratorManagement.content });
      if (!orchestratorManagement.success) break;
      const nextAgent = extractNextAgent(orchestratorManagement.content);
      const customPrompt = extractCustomPrompt(orchestratorManagement.content);
      if (!nextAgent || !agents.includes(nextAgent)) break;
      if (totalMessages >= maxMessages - 1) break;
      const agentResponse = await callProvider(nextAgent, dynamicRound + 1, allResponses, customPrompt);
      allResponses.push({ ...agentResponse, round: `dynamic-${dynamicRound}` });
      totalMessages++;
      agentTurnCount[nextAgent]++;
      history.push({ sender: nextAgent, content: agentResponse.content });
      if (!agentResponse.success) console.log(`${nextAgent} dynamic round ${dynamicRound} failed:`, agentResponse.error);
      dynamicRound++;
      if (totalMessages >= maxMessages - 1) debateActive = false;
    }

    // 4. Final summary
    const summaryResponse = await callProvider('summary', null, allResponses);
    allResponses.push({ ...summaryResponse, model: 'summary', round: 'summary' });
    res.json({ responses: allResponses });
  } catch (error) {
    console.error('Experimentation orchestration error:', error);
    res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Experimentation API is running' });
});

// Anthropic API test endpoint
app.post('/api/test/anthropic', async (req, res) => {
  try {
    if (!req.body || typeof req.body !== 'object') {
      return res.status(400).json({ error: 'Missing request body' });
    }
    const { apiKey } = req.body;
    if (!apiKey || typeof apiKey !== 'string') {
      return res.status(400).json({ error: 'Invalid Anthropic API key' });
    }
    if (!apiKey.startsWith('sk-ant-')) {
      return res.status(400).json({ error: 'Anthropic API key must start with "sk-ant-"' });
    }
    if (apiKey.length < 20) {
      return res.status(400).json({ error: 'Anthropic API key appears to be too short' });
    }
    try {
      const testResponse = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          model: 'claude-3-haiku-20240307',
          max_tokens: 10,
          messages: [
            { role: 'user', content: 'Hello' }
          ]
        })
      });
      if (!testResponse.ok) {
        const errorData = await testResponse.text();
        if (testResponse.status === 401) {
          return res.status(400).json({ error: 'Invalid Anthropic API key - authentication failed' });
        }
        if (testResponse.status === 429) {
          return res.status(400).json({ error: 'Anthropic API rate limit exceeded - please try again later' });
        }
        throw new Error(`Anthropic API error: ${testResponse.status} - ${errorData}`);
      }
      res.json({ model: 'anthropic', content: 'Test successful - Anthropic API key is valid' });
    } catch (fetchError) {
      console.error('Anthropic API test error:', fetchError);
      res.status(400).json({ error: 'Failed to connect to Anthropic API - please check your key and try again' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Experimentation API server running on port ${PORT}`);
});