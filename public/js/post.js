const validateKey = async () => {
    const url = apiUrl + "/validateKey"

    const data = {
        "activationKey": document.getElementById("key1").value,
        // "password": pass1,
        // "referrer": ref
    }

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
    });

    response.json().then(data => {
        if (data.status == "OK") {
            if (data.msg == "valid key") {
                sweetAlert("Validation Successful!")
                document.getElementById("validateBtn1").innerHTML = "Validated"
                document.getElementById("validateBtn1").disabled = true;
                update()
            }
            else {
                sweetAlert("Invalid Key!")
            }

            console.log(data)
        } else {
            sweetAlert(data.message)
        }
    });
}

const sendUSDT = async () => {
    if (document.getElementById("validateBtn1").innerHTML != "Validated") {
        return sweetAlert("Please validate key First!")
    }
    if (document.getElementById("wallet1").value == "") {
        return sweetAlert("Please enter wallet address!")
    }
    const url = apiUrl + "/sendUSDT"

    const data = {
        "wallet": document.getElementById("wallet1").value,
        "activationKey": document.getElementById("key1").value,
        // "password": pass1,
        // "referrer": ref
    }

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
    });

    response.json().then(data => {
        if (data.status == "OK") {
            sweetAlert(data.msg)
            if (data.msg != "USDT for this transaction is already Claimed!") {
                document.getElementById("sendUsdt1").innerHTML = "Processing.."
                document.getElementById("sendUsdt1").disabled = true;
            }
            console.log(data)
        } else {
            sweetAlert(data.msg)
        }
    });

}

const validateKey2 = async () => {
    const url = apiUrl + "/validateKey"

    const data = {
        "activationKey": document.getElementById("key2").value,
        // "password": pass1,
        // "referrer": ref
    }

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
    });

    response.json().then(data => {
        if (data.status == "OK") {
            if (data.msg == "valid key") {
                sweetAlert("Validation Successful!")
                document.getElementById("validateBtn2").innerHTML = "Validated"
                document.getElementById("validateBtn2").disabled = true;
                update()
            }
            else {
                sweetAlert("Invalid Key!")
            }

            console.log(data)
        } else {
            sweetAlert(data.message)
        }
    });
}

const sendUSDT2 = async () => {
    if (document.getElementById("validateBtn2").innerHTML != "Validated") {
        return sweetAlert("Please validate key First!")
    }
    if (document.getElementById("wallet2").value == "") {
        return sweetAlert("Please enter wallet address!")
    }
    const url = apiUrl + "/sendUSDT"

    const data = {
        "wallet": document.getElementById("wallet2").value,
        "activationKey": document.getElementById("key2").value,
        // "password": pass1,
        // "referrer": ref
    }

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
    });

    response.json().then(data => {
        if (data.status == "OK") {
            sweetAlert(data.msg)
            if (data.msg != "USDT for this transaction is already Claimed!") {
                document.getElementById("sendUsdt2").innerHTML = "Processing.."
                document.getElementById("sendUsdt2").disabled = true;
            }
            console.log(data)
        } else {
            sweetAlert(data.msg)
        }
    });

}

const update = async () => {
    document.getElementById("active").innerHTML = "Active"
    document.getElementById("ltype").innerHTML = "Test"
    document.getElementById("serial").innerHTML = "Activated"
}

const gototele = async () => {
    window.open('https://t.me/Flash_USDT_GenBot', '_blank');
}