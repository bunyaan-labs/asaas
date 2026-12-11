import { cn } from '@/core'
import React from 'react'

export const BasicVideoPlayer = ({
  src,
  onClick,
  className,
  muted,
  autoPlay,
  loop,
  playsInline,
}: {
  src: string
  onClick?: () => void
  className?: string
  muted?: boolean
  loop?: boolean
  playsInline?: boolean
  autoPlay?: boolean
}) => {
  const [isPlaying, setIsPlaying] = React.useState(false)
  const videoRef = React.useRef<HTMLVideoElement>(null)

  const togglePlay = () => {
    if (videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play()
      } else {
        videoRef.current.pause()
      }
    }
  }

  return (
    <div className="relative h-full w-full group/video cursor-pointer" onClick={togglePlay}>
      <video
        ref={videoRef}
        src={src}
        className={cn(className)}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onClick={onClick}
        controls={false}
        muted={muted}
        autoPlay={autoPlay}
        loop={loop}
        playsInline={playsInline}
      />
      {!isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="rounded-full bg-black/40 p-4 text-white backdrop-blur-sm transition-transform duration-300 group-hover/video:scale-110">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ml-1"
            >
              <polygon points="6 3 20 12 6 21 6 3" />
            </svg>
          </div>
        </div>
      )}
    </div>
  )
}
