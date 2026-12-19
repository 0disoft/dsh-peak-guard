# Peak Guard

A planned DeepSeek Harness plugin for the [official DeepSeek API](https://api-docs.deepseek.com/quick_start/pricing/). Peak token prices are twice the off-peak rates.

## Planned behavior

- Give the chat composer a subtle red tint during peak hours and show when the higher rate ends in the placeholder.
- Optionally lock input and sending during peak hours. Preserve drafts and unlock automatically when rates drop.
- Follow the Beijing schedule and Chinese public holiday exceptions. Display times in the user's local time zone.

This repository contains the initial design only. Composer locking would not stop agents already running or scheduled tasks.
