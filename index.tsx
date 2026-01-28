
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

// Register Service Worker for PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => {
        console.log('SW Registered', reg);
        // Ensure the latest service worker is active immediately
        if (reg.waiting) {
          reg.waiting.postMessage('SKIP_WAITING');
        }
      })
      .catch(err => console.log('SW Registration failed', err));
  });

  // Listen for messages from the service worker
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data === 'SW_UPDATED') {
      console.log('Service Worker updated. Please refresh the page.');
      // You could prompt the user to refresh here.
    }
  });
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
