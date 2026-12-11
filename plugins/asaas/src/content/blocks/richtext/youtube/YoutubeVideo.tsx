import React from 'react'
import ReactPlayer from 'react-player'

export const YoutubeVideoConverter = ({ node }: { node: any }) => {
  const videoUrl = node.fields.videoUrl

  return (
    <div className="not-prose mx-auto my-8 w-full min-w-[344px] max-w-2xl">
      <div className="aspect-video w-full overflow-hidden rounded-lg">
        <ReactPlayer src={videoUrl} controls width="100%" height="100%" />
      </div>
    </div>
  )
}
