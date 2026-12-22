import React, { useState, useEffect, useRef } from "react"
import { api, type PlaceSearchResult } from "../api"
import { Search, MapPin, Loader2 } from "lucide-react"

interface PlaceSearchInputProps {
  value: string
  onChange: (value: string, coords?: { lat: number; lng: number }) => void
  onSelect?: (item: PlaceSearchResult) => void
  placeholder?: string
  id?: string
  ariaLabel?: string
  className?: string
}

export function PlaceSearchInput({
  value,
  onChange,
  placeholder = "Search places, stops, stations…",
  id,
  ariaLabel,
  className = "",
}: PlaceSearchInputProps) {
  const [query, setQuery] = useState(value)
  const [suggestions, setSuggestions] = useState<PlaceSearchResult[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setQuery(value)
  }, [value])

  // Debounced search (300ms)
  useEffect(() => {
    if (query.trim().length < 3) {
      setSuggestions([])
      setLoading(false)
      return
    }

    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const results = await api.searchPlaces(query.trim())
        setSuggestions(results)
        setIsOpen(results.length > 0)
      } catch (e) {
        setSuggestions([])
      } finally {
        setLoading(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [query])

  // Close suggestions on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const handleSelect = (item: PlaceSearchResult) => {
    setQuery(item.name)
    onChange(item.name, { lat: item.lat, lng: item.lng })
    if (onSelect) onSelect(item)
    setIsOpen(false)
  }

  return (
    <div ref={wrapperRef} className="relative w-full">
      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          value={query}
          aria-label={ariaLabel || placeholder}
          placeholder={placeholder}
          onChange={(e) => {
            setQuery(e.target.value)
            onChange(e.target.value)
          }}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true)
          }}
          className={`w-full pr-8 py-2 bg-transparent text-sm font-medium focus:outline-none ${className}`}
        />
        <div className="absolute right-2 text-[var(--muted)] pointer-events-none">
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin text-[var(--primary)]" />
          ) : (
            <Search className="w-4 h-4 opacity-50" />
          )}
        </div>
      </div>

      {isOpen && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-[var(--card)] border border-[var(--hairline)] rounded-xl shadow-lg max-h-60 overflow-y-auto divide-y divide-[var(--hairline)]">
          {suggestions.map((item, idx) => (
            <button
              key={`${item.name}-${idx}`}
              type="button"
              onClick={() => handleSelect(item)}
              className="w-full text-left px-3.5 py-2.5 hover:bg-[var(--surface-hover)] flex items-start gap-2.5 transition-colors"
            >
              <MapPin className="w-4 h-4 mt-0.5 text-[var(--primary)] shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-[var(--ink)] truncate">
                  {item.name}
                </div>
                <div className="text-[10px] text-[var(--muted)] capitalize">
                  {item.type.replace(/_/g, " ")} · {item.source.replace(/_/g, " ")}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

