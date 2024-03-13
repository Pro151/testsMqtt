FROM node:18.19.0-bullseye

ENV CXXFLAGS="--std=c++14"

RUN apt update
RUN apt install -y build-essential python3 curl python3-pip
RUN pip3 install docker-compose

CMD [ "/bin/sh" ]