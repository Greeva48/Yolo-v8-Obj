"use client"

import type React from "react"

import { createContext, useContext, useState, useEffect } from "react"

interface User {
  email: string
  name: string
}

interface AuthContextType {
  user: User | null
  login: (email: string, password: string) => boolean
  signup: (email: string, password: string, name: string) => boolean
  logout: () => void
  isLoading: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (typeof window !== "undefined" && window.localStorage) {
      const users = JSON.parse(localStorage.getItem("users") || "[]")
      if (users.length === 0) {
        const demoUser = {
          email: "demo@surveillance.com",
          password: "demo123",
          name: "Demo User",
        }
        localStorage.setItem("users", JSON.stringify([demoUser]))
        console.log("[v0] Demo account created: demo@surveillance.com / demo123")
      }

      const storedUser = localStorage.getItem("currentUser")
      console.log("[v0] Checking stored user:", storedUser)
      if (storedUser) {
        setUser(JSON.parse(storedUser))
      }
    }
    setIsLoading(false)
  }, [])

  const signup = (email: string, password: string, name: string) => {
    if (typeof window === "undefined" || !window.localStorage) {
      console.log("[v0] localStorage not available")
      return false
    }

    const users = JSON.parse(localStorage.getItem("users") || "[]")
    console.log("[v0] Existing users:", users)

    if (users.find((u: any) => u.email === email)) {
      console.log("[v0] User already exists")
      return false
    }

    users.push({ email, password, name })
    localStorage.setItem("users", JSON.stringify(users))
    console.log("[v0] New user created:", { email, name })

    const newUser = { email, name }
    setUser(newUser)
    localStorage.setItem("currentUser", JSON.stringify(newUser))
    return true
  }

  const login = (email: string, password: string) => {
    if (typeof window === "undefined" || !window.localStorage) {
      console.log("[v0] localStorage not available")
      return false
    }

    const users = JSON.parse(localStorage.getItem("users") || "[]")
    console.log("[v0] Attempting login for:", email)
    console.log(
      "[v0] Available users:",
      users.map((u: any) => u.email),
    )

    const foundUser = users.find((u: any) => u.email === email && u.password === password)

    if (foundUser) {
      console.log("[v0] Login successful for:", email)
      const loggedInUser = { email: foundUser.email, name: foundUser.name }
      setUser(loggedInUser)
      localStorage.setItem("currentUser", JSON.stringify(loggedInUser))
      return true
    }
    console.log("[v0] Login failed - invalid credentials")
    return false
  }

  const logout = () => {
    console.log("[v0] User logged out")
    setUser(null)
    if (typeof window !== "undefined" && window.localStorage) {
      localStorage.removeItem("currentUser")
    }
  }

  return <AuthContext.Provider value={{ user, login, signup, logout, isLoading }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
