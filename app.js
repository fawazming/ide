// Code McSandy App Logic
class CodeMcSandy {
    constructor() {
        this.editor = null;
        this.currentMode = 'html'; // Default tab
        this.pyodide = null;
        this.currentFile = null;
        this.fileSystem = this.loadFileSystem();
        this.init();
    }

    async init() {
        // Load Pyodide (async, caches via SW)
        if (!this.pyodide) {
            try {
                this.pyodide = await loadPyodide({
                    indexURL: "https://cdn.jsdelivr.net/npm/pyodide@0.28.3/pyodide.min.js" // Use latest stable; caches offline
                });
                console.log('Pyodide loaded');
            } catch (err) {
                console.error('Pyodide load failed:', err);
                document.getElementById('py-output').innerHTML = 'Pyodide failed to load. Check internet for first run.';
            }
        }

        // Setup CodeMirror Editor
        this.editor = CodeMirror.fromTextArea(document.getElementById('editor'), {
            mode: 'htmlmixed', // Supports HTML/CSS/JS
            lineNumbers: true,
            theme: 'monokai', // Dark theme for gray bg
            tabSize: 2,
            value: this.loadCode('html') || '<h1>Hello from HTML!</h1>'
        });

        // Tab Switching
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e.target.id.replace('-tab', '')));
        });

        // File system buttons
        document.getElementById('new-file').addEventListener('click', () => this.createNewFile());
        document.getElementById('save-file').addEventListener('click', () => this.saveCode());
        document.getElementById('export-html').addEventListener('click', () => this.exportAsHTML());
        document.getElementById('import-json').addEventListener('click', () => this.importFromJSON());

        // Run Buttons
        document.getElementById('run-web').addEventListener('click', () => this.runWeb());
        document.getElementById('run-py').addEventListener('click', () => this.runPython());
        document.getElementById('clear-output').addEventListener('click', () => this.clearOutput());

        // Auto-save on change
        this.editor.on('change', () => this.saveCode());

        // Render file explorer
        this.renderFileExplorer();

        // Initial tab setup
        this.switchTab('html');
    }

    switchTab(mode) {
        this.currentMode = mode;
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('bg-blue-600'));
        document.getElementById(`${mode}-tab`).classList.add('bg-blue-600');

        // Update editor mode and content (load first file of this type)
        const modes = {
            html: 'htmlmixed',
            css: 'css',
            js: 'javascript',
            py: 'python'
        };
        this.editor.setOption('mode', modes[mode]);
        this.editor.setValue(this.loadCode(mode) || this.getDefaultCode(mode));

        // Switch preview
        const isWebMode = ['html', 'css', 'js'].includes(mode);
        document.getElementById('web-preview').classList.toggle('hidden', !isWebMode);
        document.getElementById('py-output').classList.toggle('hidden', isWebMode);

        this.clearOutput();
    }

    loadFileSystem() {
        const saved = localStorage.getItem('fileSystem');
        if (saved) {
            return JSON.parse(saved);
        }
        
        // Default file system structure
        return {
            files: [
                { id: 'index_html', name: 'index.html', type: 'html', content: '<h1>Hello from HTML!</h1>' },
                { id: 'styles_css', name: 'styles.css', type: 'css', content: 'body { background: lightblue; }' },
                { id: 'script_js', name: 'script.js', type: 'js', content: 'console.log("Hello from JS!");' },
                { id: 'main_py', name: 'main.py', type: 'py', content: 'print("Hello from Python!")' }
            ]
        };
    }

    saveFileSystem() {
        localStorage.setItem('fileSystem', JSON.stringify(this.fileSystem));
    }

    getDefaultCode(mode) {
        const defaults = {
            html: '<h1>Hello from HTML!</h1>',
            css: 'body { background: lightblue; }',
            js: 'console.log("Hello from JS!");',
            py: 'print("Hello from Python!")'
        };
        return defaults[mode];
    }

    saveCode() {
        if (this.currentFile) {
            this.currentFile.content = this.editor.getValue();
            this.saveFileSystem();
        }
    }

    loadCode(mode) {
        const file = this.fileSystem.files.find(f => f.type === mode);
        return file ? file.content : null;
    }

    renderFileExplorer() {
        const explorer = document.getElementById('file-explorer');
        explorer.innerHTML = '';
        
        this.fileSystem.files.forEach(file => {
            const fileEl = document.createElement('div');
            fileEl.className = 'cursor-pointer hover:bg-gray-600 p-1 rounded text-sm';
            fileEl.textContent = file.name;
            if (this.currentFile && this.currentFile.id === file.id) {
                fileEl.classList.add('bg-blue-600');
            }
            fileEl.addEventListener('click', () => this.openFile(file));
            explorer.appendChild(fileEl);
        });
    }

    openFile(file) {
        this.currentFile = file;
        this.currentMode = file.type;
        this.switchTab(file.type);
        this.editor.setValue(file.content);
        
        // Update tab highlighting
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('bg-blue-600'));
        document.getElementById(`${file.type}-tab`).classList.add('bg-blue-600');
        
        // Refresh explorer highlighting
        this.renderFileExplorer();
    }

    createNewFile() {
        const fileName = prompt('Enter file name (with extension, e.g., page.html):');
        if (!fileName) return;
        
        const extension = fileName.split('.').pop().toLowerCase();
        const fileType = this.getFileTypeFromExtension(extension);
        
        if (!fileType) {
            alert('Unsupported file type. Use .html, .css, .js, or .py');
            return;
        }
        
        const newFile = {
            id: Date.now().toString(),
            name: fileName,
            type: fileType,
            content: this.getDefaultCode(fileType)
        };
        
        this.fileSystem.files.push(newFile);
        this.saveFileSystem();
        this.renderFileExplorer();
        this.openFile(newFile);
    }

    getFileTypeFromExtension(ext) {
        const extensions = {
            'html': 'html',
            'htm': 'html',
            'css': 'css',
            'js': 'js',
            'javascript': 'js',
            'py': 'py',
            'python': 'py'
        };
        return extensions[ext];
    }

    importFromJSON() {
        const jsonStr = prompt('Paste your file system JSON here (exported from localStorage or another instance):');
        if (!jsonStr) return;
        try {
            const imported = JSON.parse(jsonStr);
            if (imported.files && Array.isArray(imported.files)) {
                this.fileSystem = imported;
                this.saveFileSystem();
                this.renderFileExplorer();
                if (this.currentFile) {
                    this.openFile(this.currentFile); // Refresh current
                }
                alert('Import successful!');
            } else {
                alert('Invalid JSON structure. Must have "files" array.');
            }
        } catch (err) {
            alert('Invalid JSON: ' + err.message);
        }
    }

    exportAsHTML() {
        const htmlFile = this.fileSystem.files.find(f => f.type === 'html') || { content: '' };
        const cssFile = this.fileSystem.files.find(f => f.type === 'css') || { content: '' };
        const jsFile = this.fileSystem.files.find(f => f.type === 'js') || { content: '' };
        
        const fullHtml = `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Exported Project</title>
    <style>${cssFile.content}</style>
</head>
<body>
    ${htmlFile.content}
    <script>${jsFile.content};</script>
</body>
</html>`;
        
        // Create download link
        const blob = new Blob([fullHtml], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'project.html';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    runWeb() {
        // Combine first HTML/CSS/JS for preview (assumes one primary per type)
        const html = this.loadCode('html') || '';
        const css = `<style>${this.loadCode('css') || ''}</style>`;
        const js = `<script>${this.loadCode('js') || ''};</script>`;
        const fullHtml = `<!DOCTYPE html><html><head>${css}</head><body>${html}${js}</body></html>`;

        const iframe = document.getElementById('preview-iframe');
        iframe.srcdoc = fullHtml;
    }

    async runPython() {
        if (!this.pyodide) {
            document.getElementById('py-output').innerHTML = 'Pyodide not loaded. Try reloading.';
            return;
        }

        const code = this.editor.getValue();
        try {
            // Redirect stdout to capture output
            let output = '';
            const oldWrite = sys.stdout.write;
            sys.stdout.write = (str) => { output += str; };

            await this.pyodide.runPythonAsync(code);

            // Restore stdout
            sys.stdout.write = oldWrite;

            document.getElementById('py-output').innerHTML = output || 'No output.';
        } catch (err) {
            document.getElementById('py-output').innerHTML = `Error: ${err.message}`;
        }
    }

    clearOutput() {
        document.getElementById('py-output').innerHTML = '';
        document.getElementById('preview-iframe').srcdoc = '';
    }
}

// Pyodide global (for stdout redirection)
let sys;

// Load Pyodide (exposed globally for app)
async function loadPyodide({ indexURL }) {
    const pyodide = await window.loadPyodide({ indexURL });
    sys = pyodide.globals.get('sys');
    return pyodide;
}

// Expose loadPyodide globally
window.loadPyodide = loadPyodide;

// Initialize App
document.addEventListener('DOMContentLoaded', () => new CodeMcSandy());