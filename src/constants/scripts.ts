export const getRenewalScript = (nin: string, anemId: string) => `
  (function() {
    // 1. Setup Logging
    const originalLog = console.log;
    console.log = function(...args) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'log', message: args.join(' ') }));
        }
        originalLog.apply(console, args);
    };

    // Helper: Download PDF as Base64
    function downloadPdfAsBase64(url) {
        console.log('Attempting to fetch PDF blob: ' + url);
        updateBanner('جاري تحميل PDF من: ' + url.substring(0, 30) + '...');
        
        var xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.responseType = 'blob'; // Critical
        
        xhr.onload = function() {
            console.log('XHR completed with status: ' + this.status);
            if (this.status === 200) {
                var blob = this.response;
                console.log('Blob size: ' + blob.size + ' bytes, type: ' + blob.type);
                
                if (blob.size === 0) {
                    console.log('ERROR: Blob is empty!');
                    updateBanner('خطأ: الملف فارغ');
                    return;
                }
                
                var reader = new FileReader();
                reader.readAsDataURL(blob);
                reader.onloadend = function() {
                    var base64data = reader.result;
                    console.log('Base64 conversion complete, length: ' + base64data.length);
                    updateBanner('تم التحميل بنجاح! جاري الحفظ...');
                    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                        window.ReactNativeWebView.postMessage(JSON.stringify({ 
                            type: 'pdf_base64', 
                            data: base64data 
                        }));
                    }
                }
                reader.onerror = function(e) {
                    console.log('FileReader error: ' + e);
                    updateBanner('خطأ في قراءة الملف');
                };
            } else {
                console.log('Failed to fetch PDF: Status ' + this.status);
                updateBanner('فشل التحميل: ' + this.status);
                // Fallback to screenshot
                if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'capture_proof' }));
                }
            }
        };
        xhr.onerror = function() {
            console.log('XHR Error fetching PDF - likely CORS or network issue');
            updateBanner('خطأ: لا يمكن الوصول للملف (CORS)');
            // Fallback to screenshot
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'capture_proof' }));
            }
        };
        xhr.send();
    }

    // 2. State & config
    let attempts = 0;
    let stage = 'fill'; 
    let checkCooldown = 0; 
    let pdfFound = false;

    // --- TECHNIQUES FROM AUTO-FILL DOC ---

    // technique: dispatch multiple events to ensure framework detection
    function triggerEvents(element) {
        if (!element) return;
        const events = ['input', 'change', 'blur', 'focus'];
        events.forEach(eventType => {
            const event = new Event(eventType, { bubbles: true, cancelable: true });
            element.dispatchEvent(event);
        });
    }

    // technique: logic to set value without relying on simple .value assignment
    function setNativeValue(element, value) {
      if (!element) return;
      const lastValue = element.value;
      element.value = value;
      element.style.backgroundColor = '#fff9c4'; 
      const tracker = element._valueTracker;
      if (tracker) tracker.setValue(lastValue);
      triggerEvents(element);
    }

    // technique: "Mobile-First Saturation" - Touch + Pointer + Mouse
    function simulateHumanInteraction(element) {
        if(!element) return;
        const config = { view: window, bubbles: true, cancelable: true, buttons: 1 };
        
        // Touch (Critical)
        try {
            const touchEvent = new TouchEvent('touchstart', {
                bubbles: true, cancelable: true, view: window,
                touches: [new Touch({ identifier: Date.now(), target: element })]
            });
            element.dispatchEvent(touchEvent);
            element.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, view: window }));
        } catch(e) {}

        // Pointer/Mouse (Fallback)
        try {
             element.dispatchEvent(new PointerEvent('pointerdown', config));
             element.dispatchEvent(new MouseEvent('mousedown', config));
             element.dispatchEvent(new PointerEvent('pointerup', config));
             element.dispatchEvent(new MouseEvent('mouseup', config));
             element.dispatchEvent(new MouseEvent('click', config));
        } catch(e) { 
             element.click(); 
        }
    }

    // technique: Force checkbox state + notify
    function setNativeChecked(element, checked) {
      if (!element) return;
      const lastChecked = element.checked;
      element.checked = checked;
      const tracker = element._valueTracker;
      if (tracker) tracker.setValue(lastChecked ? 'on' : 'off');
      element.dispatchEvent(new Event('click', { bubbles: true }));
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function updateBanner(text) {
        const existingBanner = document.getElementById('anem-helper-banner');
        if (!existingBanner) {
            const banner = document.createElement('div');
            banner.id = 'anem-helper-banner';
            banner.style.cssText = 'position:fixed;top:0;left:0;width:100%;background-color:#1E88E5;color:white;padding:12px;z-index:99999;text-align:center;font-size:14px;direction:rtl;box-shadow: 0 2px 5px rgba(0,0,0,0.2);';
            banner.innerText = text;
            document.body.prepend(banner);
        } else {
            existingBanner.innerText = text;
        }
    }

    // setupDownloadInterception removed

    function runSequence() {
      // 1. FILL STAGE
      if (stage === 'fill') {
          const ninInput = 
            document.getElementById('nin') || 
            document.querySelector('input[name="nin"]') ||
            document.querySelector('input[placeholder*="Identification"]') ||
            document.querySelector('input[placeholder*="NIN"]');
            
          const anemInput = 
            document.getElementById('anem_id') || 
            document.querySelector('input[name="anem_id"]') ||
            document.getElementById('numero_inscription') ||
            document.querySelector('input[name="numero_inscription"]') ||
            document.querySelector('input[placeholder*="Inscription"]') ||
            document.querySelector('input[placeholder*="inscription"]');

          if (ninInput && anemInput) {
              if (ninInput.value !== '${nin}') setNativeValue(ninInput, '${nin}');
              if (anemInput.value !== '${anemId}') setNativeValue(anemInput, '${anemId}');
              
              stage = 'check';
              updateBanner('تم ملء البيانات...');
          } else {
              let missing = [];
              if (!ninInput) missing.push('رقم التعريف');
              if (!anemInput) missing.push('رقم التسجيل');
              if (attempts % 10 === 0) updateBanner('جاري البحث عن: ' + missing.join(' و '));
          }
      }

      // 2. CHECK STAGE
      if (stage === 'check') {
          if (checkCooldown > 0) {
              checkCooldown--;
              // Check aggressively to exit early if user did it or previous loop worked
              const checkbox = document.getElementById('acceptTerms') || document.querySelector('input[type="checkbox"]');
              if (checkbox && checkbox.checked) {
                  stage = 'submit'; // Go straight to submit, skipping wait_submit logic to speed up
                  checkCooldown = 0;
                  return;
              }
              return; 
          }

          const checkbox = document.getElementById('acceptTerms') || document.querySelector('input[type="checkbox"]');
          
          if (checkbox && checkbox.checked) {
              checkbox.style.outline = '3px solid green';
              stage = 'submit';
              updateBanner('تم الاختيار.');
          } else if (checkbox) {
              updateBanner('تحديد المربع (محاولة كاملة)...');
              checkbox.style.border = '2px solid red';
              
              // STRATEGY: TRIPLE TAP
              // 1. Click Label
              const label = checkbox.closest('label') || document.querySelector('label[for="' + checkbox.id + '"]');
              if (label) {
                  label.style.border = '1px dashed red';
                  simulateHumanInteraction(label); 
              }
              
              // 2. Force native check
              setNativeChecked(checkbox, true);
              
              // 3. Click input as fallback
              simulateHumanInteraction(checkbox);

              // Cooldown to let React process the events
              checkCooldown = 4; 
          }
      }

      // 3. SUBMIT STAGE
      if (stage === 'submit') {
          const submitBtns = Array.from(document.querySelectorAll('button, input[type="submit"], a.btn'));
          const targetBtn = submitBtns.find(btn => {
              const t = (btn.innerText || btn.value || '').toLowerCase();
              return t.includes('valider') || t.includes('prolonger') || t.includes('renouveler') || t.includes('تأكيد') || t.includes('تمديد');
          }) || document.querySelector('button[type="submit"]');

          if (targetBtn) {
              if (targetBtn.disabled) {
                   updateBanner('الزر غير مفعل - يرجى الانتظار...');
                   // Retry check if button disabled (React might have disabled it if checkbox wasn't registered)
                   const checkbox = document.getElementById('acceptTerms');
                   if(checkbox && !checkbox.checked) {
                       stage = 'check';
                   }
                   return;
              }

              targetBtn.style.border = '3px solid red';
              targetBtn.innerText = 'نقر...';
              simulateHumanInteraction(targetBtn);
              stage = 'done';
              updateBanner('تم النقر');
          } else {
               const bodyText = (document.body.innerText || '').toLowerCase();
               if (bodyText.includes('validée') || bodyText.includes('valide jusqu') || bodyText.includes('en cours') || bodyText.includes('enregistrée')) {
                   stage = 'done';
                   updateBanner('تم ✅ - جاري حفظ الإثبات...');
                   
                   // Try to find PDF link
                   const pdfLink = Array.from(document.querySelectorAll('a')).find(a => a.href && a.href.endsWith('.pdf'));
                   if (pdfLink && !pdfFound) {
                       pdfFound = true;
                       downloadPdfAsBase64(pdfLink.href);
                   } else {
                       // Fallback to screenshot
                       if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                           setTimeout(function() {
                               window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'capture_proof' }));
                           }, 1000);
                       }
                   }
               } else {
                   if (attempts % 10 === 0) updateBanner('جاري البحث عن زر التمديد...');
               }
          }
      }

      if (stage === 'done') {
           // Continually check for PDF even in done stage
           // Search both links AND buttons
           const pdfCandidates = Array.from(document.querySelectorAll('a, button'));
           const pdfLink = pdfCandidates.find(el => {
               const h = (el.href || '').toLowerCase();
               const t = (el.innerText || el.textContent || '').toLowerCase();
               // Robust Match: Extension OR Keywords in href OR Keywords in text
               return (
                   h.endsWith('.pdf') || 
                   h.includes('print') || h.includes('imprimer') || h.includes('telecharger') || h.includes('attestation') ||
                   t.includes('imprimer') || t.includes('télécharger') || t.includes('attestation') || t.includes('شهادة') || t.includes('pdf') ||
                   t.includes('download')
               );
           });

           if (pdfLink && !pdfFound) {
               pdfFound = true; 
               updateBanner('جاري تحميل ملف PDF...');
               // If it's a button without href, click it first
               if (!pdfLink.href && pdfLink.tagName === 'BUTTON') {
                   pdfLink.click();
                   // Wait a moment for any redirect/download to happen
                   setTimeout(function() {
                       // Try to find the actual PDF link after button click
                       const actualPdfLink = Array.from(document.querySelectorAll('a')).find(a => a.href && a.href.endsWith('.pdf'));
                       if (actualPdfLink) {
                           downloadPdfAsBase64(actualPdfLink.href);
                       }
                   }, 1000);
               } else if (pdfLink.href) {
                   downloadPdfAsBase64(pdfLink.href);
               }
           } else if (!pdfFound && attempts % 100 === 0 && attempts > 200) {
              // Explicitly fallback if taking too long (increased from 20 to 100, and only after 200 attempts)
              updateBanner('لم يتم العثور على PDF - جاري التقاط صورة...');
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                 window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'capture_proof' }));
                 pdfFound = true; // Stop searching to prevent double logging
              }
           }
           
           if (attempts > 3000) clearInterval(intervalId); // Stop eventually
      }
      
      attempts++;
    }

    const intervalId = setInterval(runSequence, 100); 
  })();
`;

export const getPhoneChangeScript = (nin: string, anemId: string, newPhone: string) => `
  (function() {
    const originalLog = console.log;
    console.log = function(...args) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'log', message: args.join(' ') }));
        }
        originalLog.apply(console, args);
    };

    let attempts = 0;
    let stage = 'fill'; 
    let checkCooldown = 0;

    function triggerEvents(element) {
        if (!element) return;
        const events = ['input', 'change', 'blur'];
        events.forEach(eventType => {
            const event = new Event(eventType, { bubbles: true, cancelable: true });
            element.dispatchEvent(event);
        });
    }

    function setNativeValue(element, value) {
      if (!element) return;
      const lastValue = element.value;
      element.value = value;
      element.style.backgroundColor = '#fff9c4';
      const tracker = element._valueTracker;
      if (tracker) tracker.setValue(lastValue);
      triggerEvents(element);
    }
    
    function simulateHumanInteraction(element) {
        if(!element) return;
        const config = { view: window, bubbles: true, cancelable: true, buttons: 1 };
        try {
            const touchEvent = new TouchEvent('touchstart', {
                bubbles: true, cancelable: true, view: window,
                touches: [new Touch({ identifier: Date.now(), target: element })]
            });
            element.dispatchEvent(touchEvent);
            element.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, view: window }));
        } catch(e) {} 
        try {
             element.dispatchEvent(new PointerEvent('pointerdown', config));
             element.dispatchEvent(new MouseEvent('mousedown', config));
             element.dispatchEvent(new PointerEvent('pointerup', config));
             element.dispatchEvent(new MouseEvent('mouseup', config));
             element.dispatchEvent(new MouseEvent('click', config));
        } catch(e) { element.click(); }
    }

    function setNativeChecked(element, checked) {
        if (!element) return;
        const lastChecked = element.checked;
        element.checked = checked;
        const tracker = element._valueTracker;
        if (tracker) tracker.setValue(lastChecked ? 'on' : 'off');
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function updateBanner(text) {
        const existingBanner = document.getElementById('anem-helper-banner');
        if (!existingBanner) {
            const banner = document.createElement('div');
            banner.id = 'anem-helper-banner';
            banner.style.cssText = 'position:fixed;top:0;left:0;width:100%;background-color:#1E88E5;color:white;padding:12px;z-index:99999;text-align:center;font-size:14px;direction:rtl;box-shadow: 0 2px 5px rgba(0,0,0,0.2);';
            banner.innerText = text;
            document.body.prepend(banner);
        } else {
            existingBanner.innerText = text;
        }
    }

    function runSequence() {
      // 1. FILL STAGE
      if (stage === 'fill') {
          const ninInput = 
            document.getElementById('nin') || 
            document.querySelector('input[name="nin"]') ||
            document.querySelector('input[placeholder*="Identification"]') ||
            document.querySelector('input[placeholder*="NIN"]');
            
          const anemInput = 
            document.getElementById('anem_id') || 
            document.querySelector('input[name="anem_id"]') ||
            document.getElementById('numero_inscription') ||
            document.querySelector('input[name="numero_inscription"]') ||
            document.querySelector('input[placeholder*="Inscription"]') ||
            document.querySelector('input[placeholder*="inscription"]');
          
          const phoneInput = 
            document.getElementById('phone') || 
            document.querySelector('input[name="phone"]') ||
            document.querySelector('input[name="mobile"]') ||
            document.querySelector('input[type="tel"]') ||
            document.querySelector('input[placeholder*="phone"]') ||
            document.querySelector('input[placeholder*="هاتف"]');

          if (ninInput && anemInput && phoneInput) {
              if (ninInput.value !== '${nin}') setNativeValue(ninInput, '${nin}');
              if (anemInput.value !== '${anemId}') setNativeValue(anemInput, '${anemId}');
              if (phoneInput.value !== '${newPhone}') setNativeValue(phoneInput, '${newPhone}');
              
              stage = 'check';
              updateBanner('تم ملء البيانات...');
          } else {
              let missing = [];
              if (!ninInput) missing.push('NIN');
              if (!anemInput) missing.push('ANEM ID');
              if (!phoneInput) missing.push('الهاتف');
              if (attempts % 10 === 0) updateBanner('جاري البحث عن: ' + missing.join(' و '));
          }
      }

      // 2. CHECK STAGE
      if (stage === 'check') {
          if (checkCooldown > 0) {
              checkCooldown--;
              const checkbox = document.getElementById('acceptTerms') || document.querySelector('input[type="checkbox"]');
              if (checkbox && checkbox.checked) {
                  stage = 'submit';
                  checkCooldown = 0;
              } else {
                  return;
              }
          }

          const checkbox = document.getElementById('acceptTerms') || document.querySelector('input[type="checkbox"]');
          
          if (checkbox && checkbox.checked) {
              checkbox.style.outline = '3px solid green';
              stage = 'submit';
              updateBanner('تم الاختيار.');
          } else if (checkbox) {
              updateBanner('تحديد المربع (محاولة كاملة)...');
              checkbox.style.border = '2px solid red';
              
              const label = checkbox.closest('label') || document.querySelector('label[for="' + checkbox.id + '"]');
              if (label) {
                  label.style.border = '1px dashed red';
                  simulateHumanInteraction(label);
              }

              setNativeChecked(checkbox, true);
              simulateHumanInteraction(checkbox);
              
              checkCooldown = 4; 
          }
      }

      // 3. SUBMIT STAGE
      if (stage === 'submit') {
          const submitBtns = Array.from(document.querySelectorAll('button, input[type="submit"], a.btn'));
          const targetBtn = submitBtns.find(btn => {
              const t = (btn.innerText || btn.value || '').toLowerCase();
              return t.includes('valider') || t.includes('modifier') || t.includes('changer') || t.includes('تأكيد');
          }) || document.querySelector('button[type="submit"]');

          if (targetBtn) {
              if (targetBtn.disabled) {
                   updateBanner('يرجى الانتظار...');
                   const checkbox = document.getElementById('acceptTerms');
                   if(checkbox && !checkbox.checked) {
                       stage = 'check';
                   }
                   return;
              }
              targetBtn.style.border = '3px solid red';
              targetBtn.innerText = 'نقر...';
              simulateHumanInteraction(targetBtn);
              stage = 'done';
              updateBanner('تم النقر');
          } else {
              if (attempts % 10 === 0) updateBanner('جاري البحث عن الزر...');
          }
      }

      if (stage === 'done') {
          clearInterval(intervalId);
      }

      attempts++;
      if (attempts > 3000) clearInterval(intervalId);
    }

    const intervalId = setInterval(runSequence, 100);
  })();
`;

export const getFillActiveElementScript = (value: string) => `
  (function() {
    var el = document.activeElement;
    var val = "${value}";

    if(!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) {
        var inputs = document.querySelectorAll('input:focus');
        if(inputs.length > 0) el = inputs[0];
    }

    if(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
       el.focus();
       
       // Strategy: Simulate actual command execution for insertText (most robust for WYSIWYG/modern inputs)
       var success = false;
       try {
          success = document.execCommand('insertText', false, val);
       } catch(e) {}

       if (!success) {
           // Fallback: Native setter + events
            var nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
            if (nativeInputValueSetter) {
                nativeInputValueSetter.call(el, val);
            } else {
                el.value = val;
            }
            
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
       } else {
           // Even if execCommand worked, dispatch input to be safe
           el.dispatchEvent(new Event('input', { bubbles: true }));
       }

       // Visual confirm
       el.style.backgroundColor = '#e8f5e9';
       el.style.border = '2px solid #4CAF50';
       
    } else {
        var banner = document.createElement('div');
        banner.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:rgba(200,0,0,0.9);color:white;padding:15px;border-radius:10px;z-index:999999;font-size:16px;box-shadow: 0 4px 6px rgba(0,0,0,0.1);';
        banner.innerText = '⚠️ يرجى الدخول للحقل (Focus) أولاً';
        document.body.appendChild(banner);
        setTimeout(function(){ banner.remove(); }, 3000);
    }
  })();
`;
