
        window.addEventListener('error', function(event) {
            document.getElementById('error-overlay').style.display = 'block';
            document.getElementById('error-overlay').innerText += event.error ? event.error.stack : event.message + '\n';
        });
        window.addEventListener('unhandledrejection', function(event) {
            document.getElementById('error-overlay').style.display = 'block';
            document.getElementById('error-overlay').innerText += 'Promise Rejection: ' + (event.reason ? event.reason.stack || event.reason : event) + '\n';
        });
    
