import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const { channelType } = await request.json();
    const apiKey = process.env.DAILY_API_KEY;

    // Create a private, temporary room that expires in 1 hour
    const exp = Math.floor(Date.now() / 1000) + 3600;

    const response = await fetch('https://api.daily.co/v1/rooms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        privacy: 'public',
        properties: {
          exp,
          enable_chat: true,
          start_video_off: channelType !== 'video',
          start_audio_off: channelType === 'chat',
        },
      }),
    });

    const room = await response.json();

    if (!response.ok) {
      return NextResponse.json({ error: room.info || 'Failed to create room' }, { status: 500 });
    }

    return NextResponse.json({ url: room.url });
  } catch (error) {
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}