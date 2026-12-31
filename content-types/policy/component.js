// "Save as PDF": opens the browser's print dialog, which can save one.

document.addEventListener('click', (event) => {
  if (event.target.closest('.policy-print')) window.print();
});
