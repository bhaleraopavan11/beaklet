// Web addresses typed by the public. Mail apps turn "evil-site.com/x" into a link just as they do
// "https://…", so bare domains count too. Only common endings are matched, so that addresses such as
// "Dr.Ambedkar Marg" or "M.G.Road" are left alone.
const ENDINGS =
  'com|net|org|edu|gov|in|co|io|ai|app|dev|biz|info|me|us|uk|de|fr|ru|cn|jp|au|ca|ae|sg|eu|xyz|top|online|site|shop|store|' +
  'click|link|live|work|tech|space|website|icu|vip|win|bid|loan|support|help|page|cloud|digital|today|world|life|fun|pro|' +
  'tk|ml|ga|cf|gq|ly|to|cc|tv|ws|mobi|asia|zip|mov';

// Every repetition has a limit, which keeps the search quick however long or odd the text is.
const LINK = [
  String.raw`[a-z][a-z0-9+.-]{0,30}:\/\/\S*`,
  String.raw`www\.\S*`,
  String.raw`(?:[a-z0-9-]{1,63}\.){0,8}[a-z0-9-]{2,63}\.(?:${ENDINGS})(?![a-z0-9-])(?:[\/?#:]\S*)?`,
].join('|');

export const hasLink = (text) => new RegExp(LINK, 'i').test(String(text ?? ''));
export const removeLinks = (text) => String(text ?? '').replace(new RegExp(LINK, 'gi'), '[link removed]');
