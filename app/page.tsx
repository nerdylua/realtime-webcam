"use client"

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { 
  Play, 
  Square, 
  Terminal, 
  Aperture,
  Cpu,
  Radio,
  Maximize2,
  ChevronDown,
  ChevronUp,
  PanelLeftClose,
  PanelLeftOpen,
  Loader2
} from 'lucide-react'
import gsap from 'gsap'

export default function RealtimeWebcam() {
  const [baseUrl, setBaseUrl] = useState("http://localhost:8080")
  const [instruction, setInstruction] = useState("What do you see?")
  const [intervalMs, setIntervalMs] = useState("500")
  const [isProcessing, setIsProcessing] = useState(false)
  const [isStarting, setIsStarting] = useState(false)
  const [response, setResponse] = useState("")
  const [logs, setLogs] = useState<string[]>([])
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const isRequestPending = useRef(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const responseRef = useRef<HTMLDivElement>(null)
  const intervalIdRef = useRef<NodeJS.Timeout | null>(null)
  const terminalRef = useRef<HTMLDivElement>(null)

  const addLog = useCallback((msg: string) => {
    const timestamp = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
    setLogs(prev => [`[${timestamp}] ${msg}`, ...prev].slice(0, 50))
  }, [])

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream
    } else if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [stream])

  useEffect(() => {
    return () => {
      stopService()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const startService = async () => {
    setIsStarting(true)
    setCameraError(null)
    addLog("Initiating system sequence...")

    try {
      addLog("Requesting optical sensor access...")
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          facingMode: "user"
        }, 
        audio: false 
      })
      
      setStream(mediaStream)
      addLog("Sensor online.")
      
      setIsProcessing(true)
      setIsStarting(false)
      addLog("Inference loop started.")
      
      setTimeout(() => {
        sendData()
        const ms = parseInt(intervalMs, 10)
        intervalIdRef.current = setInterval(sendData, ms)
      }, 500)

    } catch (err: any) {
      console.error("Error accessing camera:", err)
      setCameraError(`Signal Lost: ${err.message}`)
      addLog(`Critical Error: ${err.message}`)
      setIsStarting(false)
      setIsProcessing(false)
    }
  }

  const stopService = () => {
    if (intervalIdRef.current) {
      clearInterval(intervalIdRef.current)
      intervalIdRef.current = null
    }
    
    if (stream) {
      stream.getTracks().forEach(track => track.stop())
      setStream(null)
    }

    setIsProcessing(false)
    addLog("System standby.")
  }

  const toggleService = () => {
    if (isProcessing || isStarting) {
      stopService()
    } else {
      startService()
    }
  }

  const captureImage = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return null
    const video = videoRef.current
    const canvas = canvasRef.current

    if (video.readyState !== 4) return null

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) return null

    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.8)
  }, [])

  const sendData = useCallback(async () => {
    if ((!intervalIdRef.current && !isStarting) || isRequestPending.current) return 

    const imageBase64URL = captureImage()
    if (!imageBase64URL) {
      return
    }

    isRequestPending.current = true
    try {
      const res = await fetch(`${baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          max_tokens: 150,
          messages: [
            { role: 'user', content: [
              { type: 'text', text: instruction },
              { type: 'image_url', image_url: {
                url: imageBase64URL,
              } }
            ] },
          ]
        })
      })

      if (!res.ok) {
        const errorData = await res.text().catch(() => "Unknown error")
        throw new Error(`${res.status} ${errorData}`)
      }

      const data = await res.json()
      const content = data.choices[0]?.message?.content || "Null response."
      setResponse(content)
      
      if (responseRef.current) {
        gsap.killTweensOf(responseRef.current)
        gsap.fromTo(responseRef.current,
          { opacity: 0.4, x: -5 },
          { opacity: 1, x: 0, duration: 0.4, ease: "power3.out" }
        )
      }
      
      addLog("Inference complete.")

    } catch (error: any) {
      console.error('Error sending data:', error)
      addLog(`API Failure: ${error.message}`)
      setResponse(`Connection Error: ${error.message}`) 
    } finally {
      isRequestPending.current = false
    }
  }, [baseUrl, instruction, captureImage, addLog, isStarting])

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = 0
    }
  }, [logs])

  return (
    <div className="dark min-h-screen bg-black text-white font-sans overflow-hidden selection:bg-white/30 selection:text-white">
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-neutral-900/40 via-black to-black opacity-80" />
        <div 
          className="absolute inset-0 opacity-[0.03]" 
          style={{ 
            backgroundImage: `linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)`, 
            backgroundSize: '30px 30px' 
          }}
        />
      </div>

      <div className="relative z-10 h-screen flex flex-col p-4 md:p-6 max-w-[1920px] mx-auto">
        
        <header className="flex justify-between items-start mb-4 shrink-0">
          <div className="flex items-center gap-4">
            <div className="size-10 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xl flex items-center justify-center shadow-2xl">
              <Aperture className={`size-5 text-white transition-transform duration-[5000ms] ${isProcessing ? 'animate-spin-slow' : ''}`} />
            </div>
            <div>
              <h1 className="text-lg font-light tracking-tight text-white/90">Vision<span className="font-semibold text-white">Pro</span></h1>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`size-1 rounded-full ${stream ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-red-500'}`} />
                <p className="text-[9px] text-white/40 uppercase tracking-widest font-mono">
                  {stream ? 'SYSTEM ONLINE' : 'STANDBY'}
                </p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
             <div className="hidden md:flex flex-col items-end text-right mr-2">
                <span className="text-[9px] text-white/30 font-mono tracking-widest">LATENCY</span>
                <span className="text-[10px] font-mono text-white/60">{intervalMs}ms</span>
             </div>
             <Button 
                variant="outline" 
                size="icon" 
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className="rounded-full size-9 border-white/10 bg-white/5 hover:bg-white/10 text-white/70 backdrop-blur-md transition-colors"
             >
                {isSidebarOpen ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
             </Button>
          </div>
        </header>

        <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 lg:gap-6 relative">
          
          <div 
            className={`
              absolute lg:relative z-20 h-full flex flex-col gap-4 transition-all duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]
              ${isSidebarOpen ? 'w-full lg:w-[320px] translate-x-0 opacity-100' : 'w-0 -translate-x-full lg:translate-x-0 lg:w-0 lg:opacity-0 overflow-hidden pointer-events-none'}
            `}
          >
            <Card className="rounded-2xl border border-white/10 bg-[#0A0A0A]/80 backdrop-blur-2xl shadow-2xl overflow-hidden shrink-0">
              <CardContent className="p-5 space-y-5">
                
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                     <label className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">Prompt Mode</label>
                     <Cpu className="size-3 text-white/30" />
                  </div>
                  
                  <div className="relative">
                    <Textarea 
                      value={instruction}
                      onChange={e => setInstruction(e.target.value)}
                      placeholder="Enter visual prompt..."
                      className="bg-black/40 border-white/5 rounded-xl text-sm min-h-[100px] p-4 resize-none focus-visible:ring-1 focus-visible:ring-white/20 transition-all placeholder:text-white/20"
                    />
                    <div className="absolute bottom-3 right-3">
                      <div className="size-1.5 rounded-full bg-white/20" />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">Parameters</label>
                  
                  <div className="grid gap-3">
                    <div className="group relative">
                      <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                        <Radio className="size-3.5 text-white/30" />
                      </div>
                      <Input 
                        value={baseUrl} 
                        onChange={e => setBaseUrl(e.target.value)} 
                        className="bg-black/40 border-white/5 rounded-lg pl-9 h-10 text-xs font-mono text-white/70 focus-visible:ring-1 focus-visible:ring-white/20"
                      />
                    </div>
                    
                    <Select value={intervalMs} onValueChange={setIntervalMs} disabled={isProcessing}>
                      <SelectTrigger className="w-full bg-black/40 border-white/5 rounded-lg h-10 text-xs font-mono text-white/70">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#111] border-white/10 rounded-xl text-white">
                        <SelectItem value="100">100ms (Turbo)</SelectItem>
                        <SelectItem value="250">250ms (Fast)</SelectItem>
                        <SelectItem value="500">500ms (Normal)</SelectItem>
                        <SelectItem value="1000">1s (Eco)</SelectItem>
                        <SelectItem value="2000">2s (Slow)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Separator className="bg-white/5" />

                <div className="grid grid-cols-1 gap-3">
                   <Button 
                    onClick={toggleService}
                    disabled={isStarting}
                    className={`w-full h-11 rounded-xl text-xs font-medium tracking-wide transition-all duration-300 shadow-lg ${
                      isProcessing 
                        ? 'bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20' 
                        : 'bg-white text-black hover:bg-white/90 disabled:opacity-50 disabled:cursor-not-allowed'
                    }`}
                  >
                    {isStarting ? (
                      <span className="flex items-center gap-2"><Loader2 className="size-3 animate-spin" /> INITIALIZING</span>
                    ) : isProcessing ? (
                      <span className="flex items-center gap-2"><Square className="size-3 fill-current" /> STOP FEED</span>
                    ) : (
                      <span className="flex items-center gap-2"><Play className="size-3 fill-current" /> START FEED</span>
                    )}
                  </Button>
                </div>

              </CardContent>
            </Card>

            <Card className={`rounded-2xl border border-white/10 bg-[#0A0A0A]/80 backdrop-blur-2xl shadow-xl overflow-hidden flex flex-col transition-all duration-300 ${isExpanded ? 'flex-1 min-h-[120px]' : 'shrink-0'}`}>
              <div 
                className="p-3 border-b border-white/5 flex items-center justify-between cursor-pointer hover:bg-white/5 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
              >
                <div className="flex items-center gap-2">
                  <Terminal className="size-3 text-white/40" />
                  <span className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">System Log</span>
                </div>
                {isExpanded ? <ChevronUp className="size-3 text-white/40" /> : <ChevronDown className="size-3 text-white/40" />}
              </div>
              <div 
                ref={terminalRef}
                className={`overflow-y-auto font-mono text-[10px] leading-4 text-white/50 space-y-1 scrollbar-hide transition-all duration-300 ${isExpanded ? 'flex-1 p-3' : 'h-0 p-0'}`}
              >
                {logs.length === 0 && <div className="text-white/20 italic">Ready...</div>}
                {logs.map((log, i) => (
                  <div key={i} className="flex gap-2">
                    <span className="text-white/20 shrink-0">➜</span>
                    <span className={i === 0 ? "text-white/80" : ""}>{log}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="flex-1 flex flex-col gap-4 min-h-0 relative transition-all duration-500 w-full max-w-5xl mx-auto">
            
            <div className="relative flex-1 rounded-2xl overflow-hidden bg-black border border-white/10 shadow-2xl group flex flex-col">
              
              <div className="relative flex-1 bg-[#050505] overflow-hidden">
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  muted
                  className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-1000 ${stream ? 'opacity-100' : 'opacity-0'}`}
                />
                
                {!stream && !isStarting && !cameraError && (
                   <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="text-center space-y-2 opacity-30">
                         <Aperture className="size-12 mx-auto" />
                         <p className="text-xs uppercase tracking-widest font-light">System Standby</p>
                      </div>
                   </div>
                )}

                <canvas ref={canvasRef} className="hidden" />

                {stream && (
                  <div className="absolute top-6 right-6 flex items-center gap-3">
                    <div className="px-3 py-1.5 rounded-full bg-black/40 border border-white/5 backdrop-blur-md text-[10px] font-mono text-white/70 flex items-center gap-2">
                        {isProcessing ? (
                          <>
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                            </span>
                            <span>LIVE INFERENCE</span>
                          </>
                        ) : (
                          <>
                            <div className="size-2 rounded-full bg-white/20" />
                            <span>CONNECTED</span>
                          </>
                        )}
                    </div>
                  </div>
                )}

                {isProcessing && stream && (
                  <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent shadow-[0_0_15px_rgba(6,182,212,0.3)] animate-scan-fast" />
                  </div>
                )}
                
                {cameraError && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#050505] z-50">
                    <div className="p-6 max-w-md bg-red-500/10 border border-red-500/20 rounded-xl text-center backdrop-blur-md">
                        <p className="text-red-400 font-mono text-sm">{cameraError}</p>
                        <Button onClick={startService} variant="link" className="text-red-400/70 mt-2 h-auto p-0">Retry Connection</Button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="min-h-[160px] max-h-[30vh] shrink-0 rounded-2xl border border-white/10 bg-[#0A0A0A]/80 backdrop-blur-xl p-6 relative overflow-hidden flex flex-col justify-center transition-all">
              <div className="absolute top-0 left-0 p-3">
                <span className="text-[10px] uppercase tracking-widest text-white/30 font-semibold flex items-center gap-2">
                  <Maximize2 className="size-3" /> Analysis Result
                </span>
              </div>
              
              <div className="relative z-10 pl-4 border-l-2 border-white/20 py-2 flex items-center">
                <div ref={responseRef} className="text-lg md:text-xl lg:text-2xl font-light leading-relaxed text-white/90 font-sans tracking-wide">
                   {response || <span className="text-white/20 animate-pulse">Waiting for visual input...</span>}
                </div>
              </div>

              <div 
                className="absolute inset-0 opacity-[0.02] pointer-events-none" 
                style={{ 
                  backgroundImage: `radial-gradient(#fff 1px, transparent 1px)`, 
                  backgroundSize: '20px 20px' 
                }}
              />
            </div>

          </div>
        </div>
      </div>
      
      <style jsx global>{`
        @keyframes scan-fast {
          0% { top: 0%; opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { top: 100%; opacity: 0; }
        }
        .animate-scan-fast {
          animation: scan-fast 2.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        .animate-spin-slow {
          animation: spin 8s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .scrollbar-hide::-webkit-scrollbar {
            display: none;
        }
        .scrollbar-hide {
            -ms-overflow-style: none;
            scrollbar-width: none;
        }
      `}</style>
    </div>
  )
}
