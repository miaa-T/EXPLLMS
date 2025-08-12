// initialCode.ts
// Returns minimal starter code for a new project

export function getInitialCode(): { [filePath: string]: string } {
  return {
    'README.md': '# Multi-Agent Collaboration Project\n\nThis project was initialized by the multi-agent development environment.\n\n## Getting Started\n\nOpen `app.js` to see the counter application.',
    'app.js': `// Multi-Agent Starter Application
console.log('🚀 Multi-Agent Development Environment Started!');

// Simple counter application
let count = 0;

function increment() {
  count++;
  updateDisplay();
  console.log('Count incremented to:', count);
}

function decrement() {
  count--;
  updateDisplay();
  console.log('Count decremented to:', count);
}

function updateDisplay() {
  const display = document.getElementById('counter');
  if (display) {
    display.textContent = count;
    console.log('Display updated to:', count);
  }
}

// Make functions globally available
window.increment = increment;
window.decrement = decrement;

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
  console.log('DOM loaded, initializing counter app...');
  document.body.innerHTML = \`
    <div style="text-align: center; margin-top: 50px; font-family: Arial, sans-serif;">
      <h1>Multi-Agent Counter App</h1>
      <p>Current count: <span id="counter">0</span></p>
      <button onclick="window.increment()" style="margin: 5px; padding: 10px 20px; background: #4CAF50; color: white; border: none; border-radius: 4px; cursor: pointer;">+</button>
      <button onclick="window.decrement()" style="margin: 5px; padding: 10px 20px; background: #f44336; color: white; border: none; border-radius: 4px; cursor: pointer;">-</button>
      <p style="color: #666; margin-top: 20px;">Ready for multi-agent collaboration!</p>
    </div>
  \`;
  updateDisplay();
  console.log('Counter app initialized successfully!');
});

// Export functions for agent modifications
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { increment, decrement, updateDisplay };
}`
  };
}
