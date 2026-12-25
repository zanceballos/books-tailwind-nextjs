import React from "react";
import { Box, Center } from "@chakra-ui/react";
import { BookifyLoader } from "../BookifyLoader";
import { JawaScavengingLoader } from "../JawaScavengingLoader";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";

const Overlay = ({ isJawa = false }) => {
  return (
    <Box
      position="fixed"
      top="0"
      left="0"
      width="100vw"
      height="100vh"
      zIndex="9999"
      bg={EDITORIAL_TOKENS.colors.overlayBg}
      backdropFilter="blur(5px)"
      display="flex"
      alignItems="center"
      justifyContent="center"
      px={4}
    >
      <Center w="100%" maxW="520px">
        {isJawa ? (
          <Box w="100%">
            <JawaScavengingLoader />
          </Box>
        ) : (
          <BookifyLoader variant="library" />
        )}
      </Center>
    </Box>
  );
};

export default Overlay;
