const { spawn } = require('child_process');
const path = require('path');

async function runChildProcess(command, args, cwd) {
    return new Promise((resolve, reject) => {
        console.log(`\n\x1b[36m>>> Executing: ${command} ${args.join(' ')}\x1b[0m`);
        const child = spawn(command, args, { cwd, shell: true, stdio: 'inherit' });

        child.on('close', code => {
            if (code === 0) resolve();
            else reject(new Error(`Command failed with exit code ${code}`));
        });
    });
}

async function retrainLiveAiModel() {
    console.log("\x1b[35m=== 🧠 CardioSentinel AI - Uploaded Report Re-Training Pipeline ===\x1b[0m\n");
    console.log("Analyzing uploaded PDF/Image patient reports to retrain live prediction models...");

    try {
        // Step 1: Export dynamically uploaded clinical PDFs/Images datasets
        await runChildProcess('node', ['export_reports_for_training.js'], __dirname);

        // Step 2: Trigger Machine Learning ensemble retraining overriding live models
        await runChildProcess('python', ['train_from_reports.py'], __dirname);

        console.log("\n\x1b[32m✅ SUCCESS: Model Successfully Retrained and Swapped In-Memory!\x1b[0m");
        console.log("\x1b[36mThe Doctor Dashboard and Patient Portals will now automatically output predictions aligned with the newly uploaded PDF reports.\x1b[0m");

        process.exit(0);
    } catch (err) {
        console.error("\x1b[31m❌ Pipeline Failed:\x1b[0m", err.message);
        process.exit(1);
    }
}

retrainLiveAiModel();
