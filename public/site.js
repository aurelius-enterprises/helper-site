(function(){
  var meta=document.querySelector('meta[name="turnstile-site-key"]');
  var key=meta?meta.content:'';
  var params=new URLSearchParams(location.search);
  document.querySelectorAll('.cf-turnstile').forEach(function(d){if(key&&key.indexOf('PLACEHOLDER')<0)d.setAttribute('data-sitekey',key);else d.setAttribute('data-sitekey',key);});
  if(document.querySelector('.cf-turnstile')){var s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js';s.async=true;s.defer=true;document.head.appendChild(s);}
  ['ref','utm_source','utm_medium','utm_campaign'].forEach(function(k){
    var v=params.get(k);var el=document.querySelector('input[name="'+k+'"]');
    if(v&&el)el.value=v.slice(0,100);
  });
  document.querySelectorAll('form[data-endpoint]').forEach(function(form){
    var out=form.querySelector('.status');
    form.addEventListener('submit',function(e){
      e.preventDefault();
      var btn=form.querySelector('button[type=submit]');
      var data={};
      new FormData(form).forEach(function(v,k){data[k]=v;});
      form.querySelectorAll('input[type=checkbox]').forEach(function(c){data[c.name]=c.checked;});
      btn.disabled=true;
      show(out,'Sending...','');
      fetch(form.getAttribute('data-endpoint'),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)})
        .then(function(r){return r.json().catch(function(){return {};}).then(function(j){return {ok:r.ok,j:j};});})
        .then(function(res){
          if(res.ok){
            show(out,form.getAttribute('data-success')||'Thank you!','ok');
            form.reset();
            if(window.turnstile)try{window.turnstile.reset();}catch(x){}
          }else{
            show(out,(res.j&&(res.j.error||res.j.message))||'Something went wrong. Please try again.','err');
          }
        })
        .catch(function(){show(out,'Could not reach the server. Please try again.','err');})
        .then(function(){btn.disabled=false;});
    });
  });
  function show(el,msg,cls){el.textContent=msg;el.className='status show '+cls;}
  // join page
  var jc=document.getElementById('join-code');
  if(jc){var m=location.pathname.match(/^\/join\/([^\/]+)/);jc.textContent=m?decodeURIComponent(m[1]):'';
    if(!m){var w=document.getElementById('join-code-wrap');if(w)w.hidden=true;}}
  // confirmed page
  var rl=document.getElementById('ref-link');
  if(rl){var c=(params.get('code')||'').replace(/[^A-Za-z0-9_-]/g,'').slice(0,40);
    if(c){var u='https://askhelper.app/?ref='+c;rl.href=u;rl.textContent=u;document.getElementById('ref-wrap').hidden=false;}}
})();
