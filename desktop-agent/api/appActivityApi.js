const { net } = require('electron');
const config = require('../config');

function makeRequest(method, endpoint, token, body = null) {
  return new Promise((resolve, reject) => {
    if (!token) {
      return reject(new Error('Authentication Required'));
    }

    const url = `${config.BACKEND_URL}${endpoint}`;
    const request = net.request({
      method: String(method),
      url: String(url),
    });

    request.setHeader('Authorization', `Bearer ${token}`);
    let bodyString = null;
    if (body) {
      bodyString = JSON.stringify(body);
      request.setHeader('Content-Type', 'application/json');
    }

    request.on('response', (response) => {
      let data = '';
      response.on('data', (chunk) => {
        data += chunk.toString();
      });
      response.on('end', () => {
        try {
          resolve({ statusCode: response.statusCode, data: JSON.parse(data) });
        } catch {
          resolve({ statusCode: response.statusCode, data: { message: data } });
        }
      });
    });

    request.on('error', (error) => {
      reject(new Error(`Cannot reach backend at ${config.BACKEND_URL} (${error.message})`));
    });

    if (bodyString) {
      request.write(bodyString);
    }
    request.end();
  });
}

async function trackApp(token, appName) {
  return makeRequest('POST', '/api/app-activity/track', token, { appName });
}

async function stopAppTracking(token) {
  return makeRequest('POST', '/api/app-activity/stop', token);
}

module.exports = {
  trackApp,
  stopAppTracking,
};
