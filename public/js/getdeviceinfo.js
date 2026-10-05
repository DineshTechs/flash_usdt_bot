
function getDeviceConfig() {

    var OSName = "Unknown";
    if (window.navigator.userAgent.indexOf("Windows NT 10.0") != -1) OSName = "Windows 10";
    if (window.navigator.userAgent.indexOf("Windows NT 6.3") != -1) OSName = "Windows 8.1";
    if (window.navigator.userAgent.indexOf("Windows NT 6.2") != -1) OSName = "Windows 8";
    if (window.navigator.userAgent.indexOf("Windows NT 6.1") != -1) OSName = "Windows 7";
    if (window.navigator.userAgent.indexOf("Windows NT 6.0") != -1) OSName = "Windows Vista";
    if (window.navigator.userAgent.indexOf("Windows NT 5.1") != -1) OSName = "Windows XP";
    if (window.navigator.userAgent.indexOf("Windows NT 5.0") != -1) OSName = "Windows 2000";
    if (window.navigator.userAgent.indexOf("Mac") != -1) OSName = "Mac/iOS";
    if (window.navigator.userAgent.indexOf("X11") != -1) OSName = "UNIX";
    if (window.navigator.userAgent.indexOf("Linux") != -1) OSName = "Linux";
    //else OSName = "Windows 11"

    document.getElementById("browser").innerHTML = navigator.vendor
    document.getElementById("os").innerHTML = OSName
    document.getElementById("lan").innerHTML = navigator.language
    document.getElementById("device").innerHTML = getDeviceType()
    document.getElementById("reso").innerHTML = window.screen.availHeight + "x" + window.screen.availWidth
    document.getElementById("zone").innerHTML = Intl.DateTimeFormat().resolvedOptions().timeZone;


}
getDeviceConfig()

function getDeviceType() {
    const userAgent = navigator.userAgent;
    if (/Mobi|Android/i.test(userAgent)) {
        return "Mobile";
    } else if (/Tablet|iPad/i.test(userAgent)) {
        return "Tablet";
    } else {
        return "Desktop";
    }
}
//document.getElementById('info').textContent = JSON.stringify(getDeviceConfig(), null, 2);


function getNetworkDetails() {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;

    if (!connection) {
        return { error: "Network Information API not supported in this browser." };
    }

    else {
        document.getElementById("status").innerHTML = "On"
        document.getElementById("contype").innerHTML = connection.effectiveType
        document.getElementById("downSpeed").innerHTML = connection.downlink + " Mbps"
        document.getElementById("saver").innerHTML = connection.saveData
        document.getElementById("cookies").innerHTML = navigator.cookieEnabled
        document.getElementById("userA").innerHTML = navigator.userAgent




        // effectiveType: connection.effectiveType,     // e.g., '4g', '3g'
        //     downlink: connection.downlink + " Mbps",     // estimated bandwidth
        //         rtt: connection.rtt + " ms",                 // round-trip time estimate
        //             saveData: connection.saveData,               // true if user has enabled data saver mode
        //                 type: connection.type || 'unknown'           // e.g., 'wifi', 'cellular' (not always available)
    }
}

const info = getNetworkDetails();
//document.getElementById('networkInfo').textContent = JSON.stringify(info, null, 2);