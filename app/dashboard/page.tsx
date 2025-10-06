"use client"

import type React from "react"

import { useState, useRef, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Video, Activity, AlertCircle, Upload, Bell, BellOff } from "lucide-react"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface DetectionEvent {
  id: number
  timestamp: string
  type: string
  message: string
}

interface DetectionBox {
  x: number
  y: number
  width: number
  height: number
  confidence: number
}

const DEMO_VIDEOS = [
  {
    id: "bank-worker",
    name: "Bank Worker Incident",
    path: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/109260314-brave-bank-worker-offers-himse-fEzMT8KC2GeoJ5L60Ko4gTuCi7tlT2.mp4",
  },
  {
    id: "suspicious-male",
    name: "Suspicious Male (4K CCTV)",
    path: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/046633070-4k-cctv-footage-suspicious-mal-qt5V9VPh8669C3XOZKW3DzGsJvOlta.mp4",
  },
  {
    id: "two-men-stealing",
    name: "Two Men Stealing",
    path: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/106318254-two-men-flee-after-stealing-90-1StPeh7c3s8KAqMV8rrXWBml0FGaFu.mp4",
  },
]

export default function DashboardPage() {
  const { user, logout, isLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/login")
    }
  }, [user, isLoading, router])

  const handleLogout = () => {
    logout()
    router.push("/")
  }

  const [isMonitoring, setIsMonitoring] = useState(false)
  const [isStarting, setIsStarting] = useState(false)
  const [suspiciousDetected, setSuspiciousDetected] = useState(false)
  const [events, setEvents] = useState<DetectionEvent[]>([])
  const [error, setError] = useState("")
  const [videoSource, setVideoSource] = useState<"webcam" | "demo" | "upload">("demo")
  const [notificationsEnabled, setNotificationsEnabled] = useState(false)
  const [uploadedVideo, setUploadedVideo] = useState<string | null>(null)
  const [selectedDemoVideo, setSelectedDemoVideo] = useState<string>(DEMO_VIDEOS[0].id)
  const [detectionBoxes, setDetectionBoxes] = useState<DetectionBox[]>([])

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const previousFrameRef = useRef<ImageData | null>(null)
  const animationFrameRef = useRef<number>()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const isMonitoringRef = useRef<boolean>(false)
  const lastNotificationTimeRef = useRef<number>(0)

  const requestNotificationPermission = async () => {
    console.log("[v0] Requesting notification permission...")
    if ("Notification" in window) {
      console.log("[v0] Current permission:", Notification.permission)
      const permission = await Notification.requestPermission()
      console.log("[v0] Permission result:", permission)
      if (permission === "granted") {
        setNotificationsEnabled(true)
        console.log("[v0] Notifications enabled successfully")
        new Notification("Notifications Enabled", {
          body: "You will receive alerts when suspicious activity is detected",
          icon: "/surveillance-camera-preview-placeholder.png",
        })
      } else {
        console.log("[v0] Notification permission denied or dismissed")
      }
    } else {
      console.log("[v0] Notifications not supported in this browser")
    }
  }

  const sendNotification = (message: string) => {
    console.log("[v0] Attempting to send notification:", message)
    console.log("[v0] Notifications enabled:", notificationsEnabled)
    console.log("[v0] Browser permission:", Notification.permission)

    if (notificationsEnabled && "Notification" in window && Notification.permission === "granted") {
      console.log("[v0] Sending notification:", message)
      new Notification("Suspicious Activity Detected!", {
        body: message,
        icon: "/surveillance-camera-preview-placeholder.png",
        badge: "/surveillance-camera-preview-placeholder.png",
        vibrate: [200, 100, 200],
      })
    } else {
      console.log("[v0] Cannot send notification - requirements not met")
    }
  }

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type.startsWith("video/")) {
      const url = URL.createObjectURL(file)
      setUploadedVideo(url)
      setError("")
      console.log("[v0] Video uploaded:", file.name, "Size:", file.size)
    } else {
      setError("Please upload a valid video file")
    }
  }

  const startMonitoring = useCallback(async () => {
    if (isStarting || isMonitoring) {
      console.log("[v0] Already starting or monitoring, ignoring click")
      return
    }

    setIsStarting(true)
    console.log("[v0] ===== START MONITORING CLICKED =====")
    console.log("[v0] Video source:", videoSource)
    console.log("[v0] Selected demo video:", selectedDemoVideo)
    console.log("[v0] Uploaded video:", uploadedVideo)

    if (!notificationsEnabled && "Notification" in window && Notification.permission !== "denied") {
      console.log("[v0] Auto-requesting notification permission...")
      try {
        const permission = await Notification.requestPermission()
        console.log("[v0] Auto-request permission result:", permission)
        if (permission === "granted") {
          setNotificationsEnabled(true)
          console.log("[v0] Notifications auto-enabled")
          new Notification("Surveillance System Active", {
            body: "Notifications enabled. You'll be alerted of suspicious activity.",
            icon: "/surveillance-camera-preview-placeholder.png",
          })
        }
      } catch (err) {
        console.log("[v0] Notification permission error:", err)
      }
    } else {
      console.log("[v0] Notification status - enabled:", notificationsEnabled, "permission:", Notification.permission)
    }

    try {
      setError("")

      if (videoSource === "demo") {
        const demoVideo = DEMO_VIDEOS.find((v) => v.id === selectedDemoVideo)
        console.log("[v0] Demo video object:", demoVideo)

        if (!demoVideo || !videoRef.current) {
          console.error("[v0] Missing demo video or video ref")
          setError("Video setup error")
          setIsStarting(false)
          return
        }

        videoRef.current.src = demoVideo.path
        videoRef.current.loop = true
        videoRef.current.muted = true

        console.log("[v0] Video src set to:", demoVideo.path)

        try {
          await videoRef.current.play()
          console.log("[v0] Video is playing!")
          setIsMonitoring(true)
          isMonitoringRef.current = true
          detectMotion()
        } catch (err) {
          console.error("[v0] Play error:", err)
          setError("Failed to play video: " + (err as Error).message)
        }
      } else if (videoSource === "webcam") {
        console.log("[v0] Requesting webcam access...")
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
        })

        if (videoRef.current) {
          videoRef.current.srcObject = stream
          streamRef.current = stream
          await videoRef.current.play()
          setIsMonitoring(true)
          isMonitoringRef.current = true
          detectMotion()
        }
      } else if (videoSource === "upload") {
        if (!uploadedVideo || !videoRef.current) {
          setError("Please upload a video first")
          setIsStarting(false)
          return
        }

        videoRef.current.src = uploadedVideo
        videoRef.current.loop = true
        videoRef.current.muted = true

        try {
          await videoRef.current.play()
          setIsMonitoring(true)
          isMonitoringRef.current = true
          detectMotion()
        } catch (err) {
          console.error("[v0] Upload play error:", err)
          setError("Failed to play uploaded video")
        }
      }
    } catch (err) {
      console.error("[v0] Start monitoring error:", err)
      setError("Error: " + (err as Error).message)
    } finally {
      setIsStarting(false)
    }
  }, [isStarting, isMonitoring, videoSource, selectedDemoVideo, uploadedVideo])

  const stopMonitoring = () => {
    console.log("[v0] Stopping monitoring")
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
      videoRef.current.src = ""
      videoRef.current.pause()
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current)
    }
    setIsMonitoring(false)
    isMonitoringRef.current = false
    setSuspiciousDetected(false)
    setDetectionBoxes([])
    setIsStarting(false)
  }

  const detectMotion = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    const overlayCanvas = overlayCanvasRef.current

    if (!video || !canvas || !overlayCanvas) {
      console.error("[v0] Missing video or canvas element")
      return
    }

    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    const overlayCtx = overlayCanvas.getContext("2d")

    if (!ctx || !overlayCtx) {
      console.error("[v0] Failed to get canvas context")
      return
    }

    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 480
    overlayCanvas.width = canvas.width
    overlayCanvas.height = canvas.height

    const checkFrame = () => {
      if (!isMonitoringRef.current) return

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      const currentFrame = ctx.getImageData(0, 0, canvas.width, canvas.height)

      if (previousFrameRef.current) {
        const motionRegions = detectMotionBlobs(previousFrameRef.current, currentFrame, canvas.width, canvas.height)

        drawDetectionBoxes(overlayCtx, motionRegions, overlayCanvas.width, overlayCanvas.height)

        if (motionRegions.length > 0) {
          const now = Date.now()
          if (now - lastNotificationTimeRef.current > 3000) {
            lastNotificationTimeRef.current = now

            console.log("[v0] Suspicious activity! Detected", motionRegions.length, "regions")
            setSuspiciousDetected(true)

            const message = `Suspicious activity detected in ${motionRegions.length} region(s)`
            const newEvent: DetectionEvent = {
              id: Date.now(),
              timestamp: new Date().toLocaleTimeString(),
              type: "suspicious",
              message,
            }
            setEvents((prev) => [newEvent, ...prev].slice(0, 10))
            sendNotification(message)

            setTimeout(() => setSuspiciousDetected(false), 3000)
          }
        }
      }

      previousFrameRef.current = currentFrame
      animationFrameRef.current = requestAnimationFrame(checkFrame)
    }

    checkFrame()
  }

  const detectMotionBlobs = (frame1: ImageData, frame2: ImageData, width: number, height: number): DetectionBox[] => {
    const threshold = 40 // Pixel difference threshold
    const minBlobSize = 2000 // Minimum pixels for a valid blob (filters noise)

    // Create binary motion mask
    const motionMask = new Uint8Array(width * height)

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4

        const diff =
          Math.abs(frame1.data[i] - frame2.data[i]) +
          Math.abs(frame1.data[i + 1] - frame2.data[i + 1]) +
          Math.abs(frame1.data[i + 2] - frame2.data[i + 2])

        motionMask[y * width + x] = diff > threshold ? 1 : 0
      }
    }

    // Find connected components (blobs)
    const visited = new Uint8Array(width * height)
    const blobs: DetectionBox[] = []

    const floodFill = (startX: number, startY: number): DetectionBox | null => {
      const stack: [number, number][] = [[startX, startY]]
      let minX = startX
      let maxX = startX
      let minY = startY
      let maxY = startY
      let pixelCount = 0

      while (stack.length > 0) {
        const [x, y] = stack.pop()!

        if (x < 0 || x >= width || y < 0 || y >= height) continue

        const idx = y * width + x
        if (visited[idx] || !motionMask[idx]) continue

        visited[idx] = 1
        pixelCount++

        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x)
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y)

        // Check 8 neighbors
        stack.push([x + 1, y])
        stack.push([x - 1, y])
        stack.push([x, y + 1])
        stack.push([x, y - 1])
        stack.push([x + 1, y + 1])
        stack.push([x - 1, y - 1])
        stack.push([x + 1, y - 1])
        stack.push([x - 1, y + 1])
      }

      // Filter out small blobs (noise)
      if (pixelCount < minBlobSize) return null

      // Add padding to bounding box
      const padding = 10
      return {
        x: Math.max(0, minX - padding),
        y: Math.max(0, minY - padding),
        width: Math.min(width - minX + padding, maxX - minX + padding * 2),
        height: Math.min(height - minY + padding, maxY - minY + padding * 2),
        confidence: Math.min(pixelCount / (width * height), 1),
      }
    }

    // Find all blobs
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x
        if (motionMask[idx] && !visited[idx]) {
          const blob = floodFill(x, y)
          if (blob) {
            blobs.push(blob)
          }
        }
      }
    }

    return blobs
  }

  const drawDetectionBoxes = (
    ctx: CanvasRenderingContext2D,
    boxes: DetectionBox[],
    canvasWidth: number,
    canvasHeight: number,
  ) => {
    ctx.clearRect(0, 0, canvasWidth, canvasHeight)

    boxes.forEach((box) => {
      ctx.strokeStyle = "#ef4444"
      ctx.lineWidth = 3
      ctx.strokeRect(box.x, box.y, box.width, box.height)

      const label = "SUS"
      const confidence = Math.round(box.confidence * 100)
      const text = `${label} ${confidence}%`

      ctx.font = "bold 16px sans-serif"
      const textMetrics = ctx.measureText(text)
      const textWidth = textMetrics.width
      const textHeight = 20

      ctx.fillStyle = "#ef4444"
      ctx.fillRect(box.x, box.y - textHeight - 4, textWidth + 12, textHeight + 4)

      ctx.fillStyle = "#ffffff"
      ctx.fillText(text, box.x + 6, box.y - 8)
    })
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
      if (uploadedVideo) {
        URL.revokeObjectURL(uploadedVideo)
      }
    }
  }, [uploadedVideo])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Loading...</p>
      </div>
    )
  }

  if (!user) {
    return null
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4">
      <div className="container mx-auto max-w-6xl">
        <header className="mb-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-balance">Surveillance Dashboard</h1>
              <p className="text-muted-foreground mt-1">Monitor with real-time suspicious activity detection</p>
            </div>
            <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
              <Button
                onClick={requestNotificationPermission}
                variant={notificationsEnabled ? "default" : "outline"}
                size="sm"
                className="gap-2"
              >
                {notificationsEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                <span className="hidden sm:inline">
                  {notificationsEnabled ? "Notifications On" : "Enable Notifications"}
                </span>
              </Button>
              <div className="text-right">
                <p className="text-sm font-medium">{user.name}</p>
                <p className="text-xs text-muted-foreground">{user.email}</p>
              </div>
              <Button onClick={handleLogout} variant="outline" size="sm">
                Logout
              </Button>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Live Camera Feed</CardTitle>
                  {isMonitoring && (
                    <Badge variant={suspiciousDetected ? "destructive" : "secondary"}>
                      {suspiciousDetected ? "Suspicious Activity!" : "Monitoring"}
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {!isMonitoring && (
                  <div className="mb-4 space-y-4">
                    <div>
                      <Label className="text-base font-semibold mb-3 block">Select Video Source</Label>
                      <RadioGroup
                        value={videoSource}
                        onValueChange={(value) => setVideoSource(value as "webcam" | "demo" | "upload")}
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="webcam" id="webcam" />
                          <Label htmlFor="webcam" className="cursor-pointer">
                            Use Webcam (Live)
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="demo" id="demo" />
                          <Label htmlFor="demo" className="cursor-pointer">
                            Use Demo CCTV Videos
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="upload" id="upload" />
                          <Label htmlFor="upload" className="cursor-pointer">
                            Upload Custom Video
                          </Label>
                        </div>
                      </RadioGroup>
                    </div>

                    {videoSource === "demo" && (
                      <div>
                        <Label className="text-sm font-medium mb-2 block">Choose Demo Video</Label>
                        <Select value={selectedDemoVideo} onValueChange={setSelectedDemoVideo}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a demo video" />
                          </SelectTrigger>
                          <SelectContent>
                            {DEMO_VIDEOS.map((video) => (
                              <SelectItem key={video.id} value={video.id}>
                                {video.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    {videoSource === "upload" && (
                      <div>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="video/*"
                          onChange={handleVideoUpload}
                          className="hidden"
                        />
                        <Button
                          onClick={() => fileInputRef.current?.click()}
                          variant="outline"
                          className="w-full gap-2"
                        >
                          <Upload className="h-4 w-4" />
                          {uploadedVideo ? "Change Video" : "Upload Video File"}
                        </Button>
                        {uploadedVideo && <p className="text-sm text-green-600 mt-2">Video uploaded successfully!</p>}
                      </div>
                    )}
                  </div>
                )}

                <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    crossOrigin="anonymous"
                    className={`w-full h-full object-cover ${!isMonitoring ? "hidden" : ""}`}
                  />
                  <canvas
                    ref={overlayCanvasRef}
                    className={`absolute inset-0 w-full h-full pointer-events-none ${!isMonitoring ? "hidden" : ""}`}
                  />
                  <canvas ref={canvasRef} className="hidden" />

                  {!isMonitoring && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-center text-white">
                        <Video className="w-16 h-16 mx-auto mb-4 opacity-50" />
                        <p className="text-lg">Camera Inactive</p>
                        <p className="text-sm opacity-75">Select source and click Start Monitoring</p>
                      </div>
                    </div>
                  )}

                  {suspiciousDetected && isMonitoring && (
                    <div className="absolute inset-0 border-4 border-red-500 pointer-events-none animate-pulse" />
                  )}
                </div>

                {error && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
                    <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-600">{error}</p>
                  </div>
                )}

                <div className="mt-4 flex gap-2">
                  {!isMonitoring ? (
                    <Button onClick={startMonitoring} className="flex-1" disabled={isStarting}>
                      {isStarting ? "Starting..." : "Start Monitoring"}
                    </Button>
                  ) : (
                    <Button onClick={stopMonitoring} variant="destructive" className="flex-1">
                      Stop Monitoring
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>System Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm flex items-center gap-2">
                    <Video className="h-4 w-4" />
                    Camera
                  </span>
                  <Badge variant={isMonitoring ? "default" : "secondary"}>{isMonitoring ? "Active" : "Inactive"}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm flex items-center gap-2">
                    <Activity className="h-4 w-4" />
                    Suspicious Detection
                  </span>
                  <Badge variant={isMonitoring ? "default" : "secondary"}>{isMonitoring ? "Running" : "Stopped"}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm flex items-center gap-2">
                    <Bell className="h-4 w-4" />
                    Notifications
                  </span>
                  <Badge variant={notificationsEnabled ? "default" : "secondary"}>
                    {notificationsEnabled ? "Enabled" : "Disabled"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    Events Logged
                  </span>
                  <Badge variant="outline">{events.length}</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Events</CardTitle>
              </CardHeader>
              <CardContent>
                {events.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No events yet</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {events.map((event) => (
                      <div key={event.id} className="p-2 bg-slate-50 rounded border border-slate-200">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium">{event.message}</p>
                          <Badge variant="outline" className="text-xs flex-shrink-0">
                            {event.timestamp}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  )
}
