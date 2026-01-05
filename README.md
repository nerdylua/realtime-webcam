# VisionPro Realtime Webcam

A high-performance, real-time computer vision interface built with Next.js and Shadcn UI. This application streams webcam feed to a multimodal LLM (SmolVLM via `llama-server`) for instant visual analysis.

## Features

- **Real-time Inference**: Continuous polling loop with optimized client-side request locking.
- **Vision Pro Aesthetic**: Glassmorphism UI, HUD-style overlays, and smooth GSAP animations.
- **Configurable Control**: Adjust polling intervals, API endpoints, and system prompts on the fly.
- **Client-Side Architecture**: Zero server-side compute; runs entirely in the browser.

## Prerequisites

You need a backend running `llama.cpp` server with a vision-capable model (e.g., SmolVLM).

1. Install [llama.cpp](https://github.com/ggml-org/llama.cpp)
2. Download a model (e.g., `SmolVLM-500M-Instruct-GGUF`)
3. Start the server:

   **With GPU acceleration:**
   ```bash
   llama-server -hf ggml-org/SmolVLM-500M-Instruct-GGUF --port 8080 -ngl 99
   ```
   > `-ngl 99` offloads 99 layers to the GPU. Adjust based on your VRAM.

   **CPU only:**
   ```bash
   llama-server -hf ggml-org/SmolVLM-500M-Instruct-GGUF --port 8080
   ```

## Getting Started

1. Clone the repository:
   ```bash
   git clone https://github.com/nerdylua/realtime-webcam.git
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) and click **Start Feed**.