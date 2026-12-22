Teens with DLD: A Self-Advocacy Guide

1. Unzip this folder.
2. Open index.html in any web browser.

Keep index.html and the assets folder together. To put the site online, upload both to a web host.

The filled-in teacher handout
-----------------------------
"Download my filled-in handout" makes the PDF inside the visitor's browser from what they
entered in My Profile. Nothing is uploaded or saved.

It uses these files in the assets folder:
  DLD-teacher-handout.pdf   the blank handout (also the "blank" download)
  handout-template.js       a copy of that PDF, used when index.html is opened from a folder
  handout-fill.js           puts the profile into the PDF's boxes
  pdf-lib.min.js            the PDF library (MIT licence, see pdf-lib.LICENSE.txt)

If you replace DLD-teacher-handout.pdf:
  - Keep the seven box names the same: name, date, teacher, strengths, challenges, helps,
    parent_comments.
  - Remake handout-template.js by running this in the folder that holds index.html:

    python3 -c "import base64;open('assets/handout-template.js','w').write('window.DLD_HANDOUT_B64=\"'+base64.b64encode(open('assets/DLD-teacher-handout.pdf','rb').read()).decode()+'\";\n')"
