---
title: Why your website feels slow, and what to check first
summary: Slow websites often have the same few causes. You can find many of them yourself, without reading any code.
date: 2026-12-21
topic: Performance
draft: true
---

A slow website is easy to notice and hard to describe. "It takes forever" can mean that the page stays white, that the photos appear late, or that a button does nothing when you tap it. These are different problems with different solutions, so it pays to look closely before changing anything.

## Look at it the way a visitor does

You visit your own website often, so your browser has already saved large parts of it. New visitors do not have that advantage.

Open the site in a private window, on a phone, using mobile data instead of your office Wi-Fi. Then watch what happens:

- **Nothing appears for a while.** The server may be slow, or the page has to wait for other files first.
- **Text appears, but photos come late.** The images are probably too large.
- **The page is visible, but does not react.** The browser is probably still busy running scripts.
- **Things jump while you read.** Space was not reserved for images, ads, or fonts.

Write down which of these you see. It is a very useful sentence to send to a developer.

## Measure once, so you can compare

Google offers a free test called [PageSpeed Insights](https://pagespeed.web.dev). Enter your address and look at the result for mobile first, because it is usually the harder one.

Do not worry too much about the score itself. Look at the three main measurements:

| Name | What it means | Good |
|---|---|---|
| LCP | When the largest part of the page is visible | 2.5 seconds or less |
| INP | How quickly the page reacts to a tap or click | 200 milliseconds or less |
| CLS | How much the page jumps around | 0.1 or less |

INP needs data from real visitors, so it can be missing for a small site. Save the result. Without it, you cannot tell later whether a change helped.

## Check the images first

Images are a very common cause, and often the easiest to fix. A photo straight from a phone can be thousands of pixels wide and several megabytes in size. On a website it is often shown in a space that needs only a small part of that.

For each large image, check three things:

1. **Dimensions.** The file should not be much wider than the space it fills. Twice the width is usually enough for sharp screens.
2. **Format.** WebP and AVIF files are usually smaller than JPEG or PNG files that look the same.
3. **Loading.** Images further down the page can wait until the visitor gets close to them.

The third point is a small change in the code:

```html
<img src="/photos/workshop.webp" width="800" height="600" loading="lazy" alt="Our workshop">
```

The `width` and `height` also reserve the space, so the text does not jump. Do not use `loading="lazy"` for the large image at the top of the page. That one should load right away.

## Count the extras

Chat windows, maps, videos, trackers, and sliders often load their own scripts. Each one seems small. Together they can be heavier than the page itself.

Make a list of everything that was added over the years, and ask for each item: who still uses this? If nobody can answer, try the site without it. That costs little and can help more than technical work.

## Then look at the server

If the page stays white even though it is simple, the delay may come from the hosting. Typical reasons are a very cheap plan shared with many other websites, a server far away from your visitors, or a system that builds every page again for each visit.

Ask your developer or hosting company whether pages are cached. With caching, a finished copy is ready to send.

## What to do first

If you have time for only one afternoon, do this:

1. Test the site on a phone, in a private window.
2. Run PageSpeed Insights and save the result.
3. Replace the largest images.
4. Remove the extras that nobody uses.
5. Test again and compare.

If it is still slow after that, you have already ruled out some usual causes. Share your notes and both test results with a developer, and they can start with the real problem.
