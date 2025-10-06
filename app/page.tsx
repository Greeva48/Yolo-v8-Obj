"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Video, Shield, Bell } from "lucide-react"
import Link from "next/link"

export default function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      <div className="container mx-auto px-4 py-16 max-w-6xl">
        <div className="text-center mb-16">
          <h1 className="text-4xl md:text-5xl font-bold text-balance mb-4">Smart Surveillance System</h1>
          <p className="text-lg text-muted-foreground text-balance mb-8">
            Real-time webcam monitoring with suspicious detection
          </p>
          <div className="flex gap-4 justify-center mb-8">
            <Link href="/login">
              <Button size="lg" variant="outline" className="text-lg px-8 bg-transparent">
                Login
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="lg" className="text-lg px-8">
                Sign Up
              </Button>
            </Link>
          </div>
          <Link href="/dashboard">
            <Button size="lg" className="text-lg px-8">
              Open Dashboard
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
          <Card>
            <CardHeader>
              <Video className="h-10 w-10 text-blue-600 mb-2" />
              <CardTitle>Live Monitoring</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                View your webcam feed in real-time directly in your browser
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <Shield className="h-10 w-10 text-green-600 mb-2" />
              <CardTitle>Suspicious Detection</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Automatically detect suspicious activities and highlight suspicious persons or objects
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <Bell className="h-10 w-10 text-orange-600 mb-2" />
              <CardTitle>Event Logging</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">Keep track of all detected events with timestamps</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  )
}
