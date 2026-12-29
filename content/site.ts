/** Settings that are not about one item of content. Leave a value empty and its control is not shown. */
export const site = {
  /**
   * Path of your résumé PDF inside `public/`. Put the file at public/content/resume.pdf
   * and set this to '/content/resume.pdf'. "Download PDF" appears only when the file is really there.
   */
  resumePdf: '/content/resume.pdf',
  /**
   * Address that accepts a POST with JSON { name, email, message } and answers 2xx only after
   * the message was delivered. The contact form appears only when this is set.
   */
  contactEndpoint: '',
};
