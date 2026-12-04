// Share one listing's permanent link (ML-F25). Platform share sheet first, then copy, then show the text.
// Returns a message for the page, or '' when nothing needs saying. No third-party script, no request.
export async function shareLink(title,url) {
  if (typeof navigator.share==='function') {
    try { await navigator.share({title,url}); return ''; }
    catch (error) { if (error?.name==='AbortError') return ''; }
  }
  try { await navigator.clipboard.writeText(url); return 'Link copied to the clipboard.'; }
  catch { return 'Copy this link: '+url; }
}
