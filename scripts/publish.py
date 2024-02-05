import paho.mqtt.client as mqtt
import random
import string
import time

def on_connect(client, userdata, flags, rc):
    print(f"Connected with result code {str(rc)}")

def on_publish(client, userdata, mid):
    print("Message Published...")

def generate_payload(size):
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=size))

client = mqtt.Client()
client.on_connect = on_connect
client.on_publish = on_publish

# Set the username and password for MQTT broker authentication
mqtt_username = "parth-test"  # Replace with your MQTT username
mqtt_password = ".LBE4kpfmt_fUqToh"  # Replace with your MQTT password
client.username_pw_set(mqtt_username, mqtt_password)

broker_address = "10.17.11.220"  # Replace with your MQTT broker address
client.connect(broker_address, 1883, 60)

num_topics = 10000  # Number of different topics
num_messages = 1000000  # Number of messages per topic
payload_sizes = [20, 100, 500, 1000, 5000,10000]  # Different payload sizes in bytes

for size in payload_sizes:
    for i in range(num_topics):
        topic = f"ENTERPRISE/SITE/AREA/CELL{i}"
        for j in range(num_messages):
            payload = generate_payload(size)
            client.publish(topic, payload)
            time.sleep(0.01)  # Adjust this to control the rate of message publishing

client.disconnect()
