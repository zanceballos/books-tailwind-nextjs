import React from "react";
import {
  Box,
  Text,
  Image,
  SimpleGrid,
  Flex,
  Badge,
  Button,
  Center,
  VStack,
  Heading,
  HStack,
  Stack,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { sanitizeBookHtml } from "../../../lib/googleBooks";
const FavouriteCard = ({ book, remove }) => {
  const volumeInfo = book?.volumeInfo || {};
  const rawDescription =
    volumeInfo.description || "No description available.";
  const thumbnail =
    volumeInfo.imageLinks?.thumbnail?.replace("http:", "https:") ||
    "/default-book.svg";

  const cleanDescription = sanitizeBookHtml(rawDescription);
  return (
    <>
      <>
        <Box
          borderWidth="1px"
          borderRadius="xl"
          bg="white"
          boxShadow="md"
          overflow="hidden"
          p={{ base: 4, md: 6 }}
          mt={2}
          h="100%"
          display={"flex"}
          flexDirection={"column"}
        >
          <Flex direction={{ base: "column", md: "row" }} h="100%" alignItems={{md: "stretch"}} gap={6}>
            <Box
              flexShrink={0}
              mx={{ base: "auto", md: 0 }}
              width={{ base: "180px", md: "200px" }}
              rounded={"lg"}
              pos={"relative"}
              height={{ base: "250px", md: "auto" }}
              _after={{
                transition: "all .3s ease",
                content: '""',
                w: "full",
                h: "full",
                pos: "absolute",
                top: 1,
                left: 0,
                backgroundImage: `url(${thumbnail})`,
                filter: "blur(15px)",
                zIndex: -1,
              }}
              _groupHover={{
                _after: {
                  filter: "blur(20px)",
                },
              }}
            >
              <Image
                src={thumbnail}
                alt={`Cover of ${volumeInfo.title || "Book"}`}
                borderRadius="lg"
                boxShadow="2xl"
                objectFit="cover"
                width="100%"
                height="auto"
                fallbackSrc="/default-book.svg"
              />
            </Box>

            <VStack align="start" spacing={3} flex={1} w="full" h="100%" justifyContent={"space-between"}>
              {/* Title and Author */}
              <Box>
                <Heading size="lg" lineHeight="tight">
                  {volumeInfo.title || "Untitled"}
                </Heading>
                <Text color="gray.600" fontWeight="medium" mt={1}>
                  by {volumeInfo.authors?.[0] || "Unknown"}
                </Text>
              </Box>

              <HStack spacing={1} align="center">
                <Text color="yellow.400" fontSize="lg">
                  ★★★★☆
                </Text>
                <Text fontSize="sm" color="gray.500" fontWeight="bold" ml={2}>
                  4.5/5
                </Text>
              </HStack>

              <Badge
                colorScheme="purple"
                variant="subtle"
                fontSize="0.7rem"
                px={3}
                py={1}
                borderRadius="full"
                textTransform="uppercase"
                letterSpacing="wider"
              >
                {volumeInfo.categories?.[0]
                  ? volumeInfo.categories[0].split("/")[0]
                  : "Uncategorized"}
              </Badge>

              <Text
                fontSize="sm"
                color="gray.700"
                noOfLines={{ base: 3, md: 4 }}
              >
                {cleanDescription}
              </Text>

              {/* Buttons located at the bottom */}
              <Stack direction="row" spacing={1} w="full" pt={0} mt="auto">
                {(() => {
                  const rawId = typeof book?.id === "string" ? book.id.trim() : "";
                  const detailHref =
                    rawId &&
                    !["undefined", "null", "nan"].includes(rawId.toLowerCase())
                      ? `/books/details/${encodeURIComponent(rawId)}`
                      : null;
                  return (
                    <Button
                      as={detailHref ? NextLink : undefined}
                      href={detailHref || undefined}
                      isDisabled={!detailHref}
                      colorScheme={"gray"}
                      mr="5px"
                    >
                      Details
                    </Button>
                  );
                })()}
                <Button
                  onClick={() => remove(book.id)}
                  bgColor={"red.500"}
                  color="white"
                >
                  Remove
                </Button>
              </Stack>
            </VStack>
          </Flex>
        </Box>
      </>
    </>
  );
};

export default FavouriteCard;
