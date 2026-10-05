const tabs2 = document.querySelectorAll(".tab2");
const tabContent2 = document.querySelectorAll(".tab-content2");

let tabNo2 = 0;
let contentNo2 = 0;

tabs2.forEach((tab2) => {
  tab2.dataset.id = tabNo2;
  tabNo2++;
  tab2.addEventListener("click", function () {
    tabs2.forEach((tab2) => {
      tab2.classList.remove("active2");
      tab2.classList.add("non-active2");
    });
    this.classList.remove("non-active2");
    this.classList.add("active2");
    tabContent2.forEach((content) => {
      content.classList.add("hidden2");
      if (content.dataset.id === tab2.dataset.id) {
        content.classList.remove("hidden2");
      }
    });
  });
});

tabContent2.forEach((content) => {
  content.dataset.id = contentNo2;
  contentNo2++;
});



function normarModeBtn() {
  document.getElementById("liceRC").style.display = 'inherit ';
  document.getElementById("testperUser").style.display = 'none ';
}
function testModeBtn() {
  document.getElementById("liceRC").style.display = 'none ';
  document.getElementById("testperUser").style.display = 'inherit ';
}
// document.getElementById("#btn1").addEventListener('click', function(){
//     console.log("hello")
//     document.getElementById("#liceRC").style.display='inherit !important'

// })
// document.getElementById("#btn2").addEventListener('click',()=>{
//     document.getElementById("#liceRC").style.display='none !important'
// })

$(".btnSelect").click(function () {
  $('.btnSelect').removeClass('filter_btn_active');
  $(this).addClass("filter_btn_active");
  var textF = $(this).text().substring(1)
  $("#amount").val(textF)


});
///////////////////////
$(".ntBtn").click(function () {
  $('.ntBtn').removeClass('network_btn_active');

  $(this).addClass('network_btn_active');



})
////////////////
//  $( ".subscription_card" ).click(function() {
//   $('.choose').hide();
//   $('.choose_plane_details').show(); 
//  })
//  /////

///back plane
$(".backplan_section").click(function () {
  $('.choose').show();
  $('.choose_plane_details').hide();
})

function choosePlaneS() {
  $('.choose').hide();
  $('#planS').show();
}
function choosePlaneM() {
  $('.choose').hide();
  $('#planM').show();
}
function choosePlaneL() {
  $('.choose').hide();
  $('#planL').show();
}
function getBestValuePlane() {
  $('.choose').hide();
  $('#planXL').show();
}

function deviceConfig() {
  document.getElementById('deviceConfigurationModal').style.display = 'flex'
}
function closeDeviceModal() {
  document.getElementById('deviceConfigurationModal').style.display = 'none'
}
function Features() {
  document.getElementById('featuresModel').style.display = 'flex'
}

function closeFeaturesModal() {
  document.getElementById('featuresModel').style.display = 'none'
}



function explorer() {
  document.getElementById('ExplorersModal').style.display = 'flex'
}

function closeExplorerseModal() {
  document.getElementById('ExplorersModal').style.display = 'none'
}

function help() {
  document.getElementById('helpModel').style.display = 'flex'
}

function closeHelpModal() {
  document.getElementById('helpModel').style.display = 'none'
}

function proxyOpen() {
  document.getElementById('proxyModal').style.display = 'flex'
}

function closeProxyModal() {
  document.getElementById('proxyModal').style.display = 'none'
}


///////model-tab
const tabs3 = document.querySelectorAll(".tab3");
const tabContent3 = document.querySelectorAll(".tab-content3");

let tabNo3 = 0;
let contentNo3 = 0;

tabs3.forEach((tab3) => {
  tab3.dataset.id = tabNo3;
  tabNo3++;
  tab3.addEventListener("click", function () {
    tabs3.forEach((tab3) => {
      tab3.classList.remove("device_c_btn_active");
      tab3.classList.add("non-active2");
    });
    this.classList.remove("non-active2");
    this.classList.add("device_c_btn_active");
    tabContent3.forEach((content) => {
      content.classList.add("hidden2");
      if (content.dataset.id === tab3.dataset.id) {
        content.classList.remove("hidden2");
      }
    });
  });
});

tabContent3.forEach((content) => {
  content.dataset.id = contentNo3;
  contentNo3++;
});

////validation
function validateS() {
  const planeSbtn = document.getElementById("planeSBtn");
  const emailS = document.getElementById("PlaneSEmail").value;
  const pattern = /^[^ ]+@[^ ]+\.[a-z]{2,3}$/;

  if (emailS.match(pattern)) {
    planeSbtn.disabled = false;
    planeSbtn.style.backgroundColor = '#3deffd'
    planeSbtn.style.cursor = 'pointer'
  } else {
    planeSbtn.disabled = true;
    planeSbtn.style.backgroundColor = '#374151'
    planeSbtn.style.backgroundColor = 'not-allowed'
  }
  if (emailS == "") {
    planeSbtn.disabled = true;
    planeSbtn.style.backgroundColor = '#374151'
    planeSbtn.style.backgroundColor = 'not-allowed'
  }
}

function validateM() {
  const planeMbtn = document.getElementById("planeMBtn");
  const emailM = document.getElementById("PlaneMEmail").value;
  const patternM = /^[^ ]+@[^ ]+\.[a-z]{2,3}$/;

  if (emailM.match(patternM)) {
    planeMbtn.disabled = false;
    planeMbtn.style.backgroundColor = '#3deffd'
    planeMbtn.style.cursor = 'pointer'
  } else {
    planeMbtn.disabled = true;
    planeMbtn.style.backgroundColor = '#374151'
    planeMbtn.style.cursor = 'not-allowed'
  }
  if (emailM == "") {
    planeMbtn.disabled = true;
    planeMbtn.style.backgroundColor = '#374151'
    planeMbtn.style.cursor = 'not-allowed'
  }
}
function validateL() {
  const planeLbtn = document.getElementById("planeLBtn");
  const emailL = document.getElementById("PlaneLEmail").value;
  const patternL = /^[^ ]+@[^ ]+\.[a-z]{2,3}$/;

  if (emailL.match(patternL)) {
    planeLbtn.disabled = false;
    planeLbtn.style.backgroundColor = '#3deffd'
    planeLbtn.style.cursor = 'pointer'
  } else {
    planeLbtn.disabled = true;
    planeLbtn.style.backgroundColor = '#374151'
    planeLbtn.style.cursor = 'not-allowed'
  }
  if (emailL == "") {
    planeLbtn.disabled = true;
    planeLbtn.style.backgroundColor = '#374151'
    planeLbtn.style.cursor = 'not-allowed'
  }
}
function validateXL() {
  const planeXLbtn = document.getElementById("planeXLBtn");
  const emailXL = document.getElementById("PlaneXLEmail").value;
  const patternXL = /^[^ ]+@[^ ]+\.[a-z]{2,3}$/;

  if (emailXL.match(patternXL)) {
    planeXLbtn.disabled = false;
    planeXLbtn.style.backgroundColor = '#3deffd'
    planeXLbtn.style.cursor = 'pointer'
  } else {
    planeXLbtn.disabled = true;
    planeXLbtn.style.backgroundColor = '#374151'
    planeXLbtn.style.cursor = 'not-allowed'
  }
  if (emailXL == "") {
    planeXLbtn.disabled = true;
    planeXLbtn.style.backgroundColor = '#374151'
    planeXLbtn.style.cursor = 'not-allowed'
  }
}


function helpSectionBack() {
  $('#helpsection').show()
  $('#gettingStarted').hide()
  $('#licenceKeyActivation').hide()
  $('#transactionMode').hide()
  $('#securityFeatures').hide()
  $('#Troubleshooting').hide()
  $('.backBtnTop').hide()
}

function gettingStarted() {
  $('#helpsection').hide()
  $('#gettingStarted').show()
  $('.backBtnTop').show()
}
function licenseKeyActivationHelp() {
  $('#helpsection').hide()
  $('#licenceKeyActivation').show()
  $('.backBtnTop').show()

}
function transactionModeHelp() {
  $('#helpsection').hide()
  $('#transactionMode').show()
  $('.backBtnTop').show()
}
function securityFeaturesHelp() {
  $('#helpsection').hide()
  $('#securityFeatures').show()
  $('.backBtnTop').show()
}
function troubleshootingHelp() {
  $('#helpsection').hide()
  $('#Troubleshooting').show()
  $('.backBtnTop').show()
}


function autoConnectProxy() {

  document.getElementById("selectServerBottom").style.display = 'flex'
  document.getElementById("selectServerPrev").style.display = 'none'
  document.getElementById("connectingText").innerText = 'Connecting to Auto Connect (Random)...'

  setTimeout(() => {
    document.getElementById('autoConnect').classList.add('proxyBtn_active')
    document.getElementById('autoConnectText').classList.add('proxy_text_active')
    document.getElementById('autoConnectBtn').style.display = "block"

    document.getElementById('proxyText').innerText = 'Random'
    document.getElementById('proxyLiveIndi').style.display = 'inherit'

    document.getElementById("selectServerBottom").style.display = 'none'
    document.getElementById("selectServerPrev").style.display = 'flex'


    document.getElementById('usaServer').classList.remove('proxyBtn_active')
    document.getElementById('usaServerText').classList.remove('proxy_text_active')
    document.getElementById('usaServerBtn').style.display = "none"

    document.getElementById('europeServer').classList.remove('proxyBtn_active')
    document.getElementById('europeServerText').classList.remove('proxy_text_active')
    document.getElementById('europeServerBtn').style.display = "none"

    document.getElementById('asiaServer').classList.remove('proxyBtn_active')
    document.getElementById('asiaServerText').classList.remove('proxy_text_active')
    document.getElementById('asiaServerBtn').style.display = "none"

    document.getElementById('defaultConnect').classList.remove('proxyBtn_active')
    document.getElementById('defaultConnectText').classList.remove('proxy_text_active')
    document.getElementById('defaultConnectBtn').style.display = "none"


  }, 1200)

 setTimeout(()=>{

     closeProxyModal()
  },1700)

}

function usaServerProxy() {

  document.getElementById("selectServerBottom").style.display = 'flex'
  document.getElementById("selectServerPrev").style.display = 'none'
  document.getElementById("connectingText").innerText = 'Connecting to USA Server...'

  setTimeout(() => {
    document.getElementById('autoConnect').classList.remove('proxyBtn_active')
    document.getElementById('autoConnectText').classList.remove('proxy_text_active')
    document.getElementById('autoConnectBtn').style.display = "none"

    document.getElementById("selectServerBottom").style.display = 'none'
    document.getElementById("selectServerPrev").style.display = 'flex'

    document.getElementById('proxyText').innerText = 'USA'
    document.getElementById('proxyLiveIndi').style.display = 'inherit'

    document.getElementById('usaServer').classList.add('proxyBtn_active')
    document.getElementById('usaServerText').classList.add('proxy_text_active')
    document.getElementById('usaServerBtn').style.display = "block"

    document.getElementById('europeServer').classList.remove('proxyBtn_active')
    document.getElementById('europeServerText').classList.remove('proxy_text_active')
    document.getElementById('europeServerBtn').style.display = "none"

    document.getElementById('asiaServer').classList.remove('proxyBtn_active')
    document.getElementById('asiaServerText').classList.remove('proxy_text_active')
    document.getElementById('asiaServerBtn').style.display = "none"

    document.getElementById('defaultConnect').classList.remove('proxyBtn_active')
    document.getElementById('defaultConnectText').classList.remove('proxy_text_active')
    document.getElementById('defaultConnectBtn').style.display = "none"

  }, 1200)

 setTimeout(()=>{

     closeProxyModal()
  },1700)

}

function europeServerProxy() {

  document.getElementById("selectServerBottom").style.display = 'flex'
  document.getElementById("selectServerPrev").style.display = 'none'
  document.getElementById("connectingText").innerText = 'Connecting to Europe Server...'

  setTimeout(() => {

    document.getElementById('autoConnect').classList.remove('proxyBtn_active')
    document.getElementById('autoConnectText').classList.remove('proxy_text_active')
    document.getElementById('autoConnectBtn').style.display = "none"


    document.getElementById("selectServerBottom").style.display = 'none'
    document.getElementById("selectServerPrev").style.display = 'flex'

    document.getElementById('proxyText').innerText = 'Europe'
    document.getElementById('proxyLiveIndi').style.display = 'inherit'

    document.getElementById('europeServer').classList.add('proxyBtn_active')
    document.getElementById('europeServerText').classList.add('proxy_text_active')
    document.getElementById('europeServerBtn').style.display = "block"

    document.getElementById('usaServer').classList.remove('proxyBtn_active')
    document.getElementById('usaServerText').classList.remove('proxy_text_active')
    document.getElementById('usaServerBtn').style.display = "none"


    document.getElementById('asiaServer').classList.remove('proxyBtn_active')
    document.getElementById('asiaServerText').classList.remove('proxy_text_active')
    document.getElementById('asiaServerBtn').style.display = "none"

    document.getElementById('defaultConnect').classList.remove('proxyBtn_active')
    document.getElementById('defaultConnectText').classList.remove('proxy_text_active')
    document.getElementById('defaultConnectBtn').style.display = "none"
  }, 1200)

 setTimeout(()=>{

     closeProxyModal()
  },1700)

}

function asiaServerProxy() {

  document.getElementById("selectServerBottom").style.display = 'flex'
  document.getElementById("selectServerPrev").style.display = 'none'
  document.getElementById("connectingText").innerText = 'Connecting to Asia Server...'


  setTimeout(() => {
    document.getElementById('autoConnect').classList.remove('proxyBtn_active')
    document.getElementById('autoConnectText').classList.remove('proxy_text_active')
    document.getElementById('autoConnectBtn').style.display = "none"

    document.getElementById("selectServerBottom").style.display = 'none'
    document.getElementById("selectServerPrev").style.display = 'flex'

    document.getElementById('proxyText').innerText = 'Asia'
    document.getElementById('proxyLiveIndi').style.display = 'inherit'

    document.getElementById('asiaServer').classList.add('proxyBtn_active')
    document.getElementById('asiaServerText').classList.add('proxy_text_active')
    document.getElementById('asiaServerBtn').style.display = "block"

    document.getElementById('usaServer').classList.remove('proxyBtn_active')
    document.getElementById('usaServerText').classList.remove('proxy_text_active')
    document.getElementById('usaServerBtn').style.display = "none"

    document.getElementById('europeServer').classList.remove('proxyBtn_active')
    document.getElementById('europeServerText').classList.remove('proxy_text_active')
    document.getElementById('europeServerBtn').style.display = "none"


    document.getElementById('defaultConnect').classList.remove('proxyBtn_active')
    document.getElementById('defaultConnectText').classList.remove('proxy_text_active')
    document.getElementById('defaultConnectBtn').style.display = "none"

  }, 1200)

  setTimeout(()=>{

     closeProxyModal()
  },1700)

}
function defaultConnectProxy() {

  document.getElementById("selectServerBottom").style.display = 'flex'
  document.getElementById("selectServerPrev").style.display = 'none'
  document.getElementById("connectingText").innerText = 'Connecting to Default Connection...'

  setTimeout(() => {
    document.getElementById('autoConnect').classList.remove('proxyBtn_active')
    document.getElementById('autoConnectText').classList.remove('proxy_text_active')
    document.getElementById('autoConnectBtn').style.display = "none"

    document.getElementById("selectServerBottom").style.display = 'none'
    document.getElementById("selectServerPrev").style.display = 'flex'

    document.getElementById('proxyText').innerText = 'Default'
    document.getElementById('proxyLiveIndi').style.display = 'none'

    document.getElementById('defaultConnect').classList.add('proxyBtn_active')
    document.getElementById('defaultConnectText').classList.add('proxy_text_active')
    document.getElementById('defaultConnectBtn').style.display = "block"

    document.getElementById('usaServer').classList.remove('proxyBtn_active')
    document.getElementById('usaServerText').classList.remove('proxy_text_active')
    document.getElementById('usaServerBtn').style.display = "none"

    document.getElementById('europeServer').classList.remove('proxyBtn_active')
    document.getElementById('europeServerText').classList.remove('proxy_text_active')
    document.getElementById('europeServerBtn').style.display = "none"

    document.getElementById('asiaServer').classList.remove('proxyBtn_active')
    document.getElementById('asiaServerText').classList.remove('proxy_text_active')
    document.getElementById('asiaServerBtn').style.display = "none"


  }, 1200)

  setTimeout(()=>{

     closeProxyModal()
  },1700)


}

