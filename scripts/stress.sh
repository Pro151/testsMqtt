#!/bin/bash

host=""
username=""
password=""
clients_num=""
messages_num=""
qos=""

image="inovex/mqtt-stresser"

usage() {
    printf "Usage: $0 --host <host> --username <username> --password <password> --clients <num_of_clients> --msgs <num_of_messages> --qos <qos_num>"
    exit 1
}

while [[ "$#" -gt 0 ]]; do
    case $1 in
        --host) host="$2"; shift 2 ;;
        --username) username="$2"; shift 2 ;;
        --password) password="$2"; shift 2 ;;
        --clients) clients_num="$2"; shift 2 ;;
        --msgs) messages_num="$2"; shift 2 ;;
        --qos) qos="$2"; shift 2 ;;
        *) printf "Unknown parameter passed: $1"; usage ;;
    esac
done

# Debug
# printf "Host IP: $host\n"
# printf "Username: $username\n"
# printf "Password: [masked]\n"
# printf "Clients: $clients_num\n"
# printf "Messages: $messages_num\n"
# printf "QoS: $qos\n\n"
printf "Additional config:\n"
printf "rampup-size: $RAMPUP_SIZE\n"
printf "rampup-delay: $RAMPUP_DELAY\n"
printf "request-timeout: $REQUEST_TIMEOUT\n"
printf "global-timeout: $GLOBAL_TIMEOUT\n\n"

if [[ -z "$host" || -z "$username" || -z "$password" || -z "$clients_num" || -z "$messages_num" || -z "$qos" ]]; then
    printf "Error: Missing required arguments."
    usage
fi

docker run --rm $image \
    -broker "tcp://$host:1883" \
    -username "$username" \
    -password "$password" \
    -num-clients "$clients_num" \
    -num-messages "$messages_num" \
    -publisher-qos "$qos" \
    -subscriber-qos "$qos" \
    -rampup-delay $RAMPUP_DELAY \
    -rampup-size $RAMPUP_SIZE \
    -timeout $REQUEST_TIMEOUT \
    -global-timeout $GLOBAL_TIMEOUT \
    -no-progress
