import {
  Box,
  Heading,
  Text,
  Flex,
  Spacer,
  Button,
  VStack,
  Image,
  useColorModeValue,
  Icon,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { FaBookOpen } from "react-icons/fa";

const FavouriteBoxList = ({ favourites }) => {
  const woodLight = "#eebb88";
  const woodDark = "#a06842";
  const shadowColor = useColorModeValue("rgba(0,0,0,0.3)", "rgba(0,0,0,0.8)");
  const emptyBorderColor = useColorModeValue("gray.300", "gray.600");
  const emptyBg = useColorModeValue("gray.50", "gray.800");
  return (
    <Box mt="5px" mb={"10px"}>
      <Heading
        size={{ base: "lg", lg: "lg", md: "md", sm: "md" }}
        mb={6}
        textTransform="capitalize"
        m="10px"
        fontWeight={"bold"}
        fontFamily={"inherit"}
      >
        Favourites
      </Heading>

      {/* Map through favourite books and display them here */}
      {favourites.length === 0 && (
        <Flex
          direction="column"
          align="center"
          justify="center"
          h="200px"
          border="2px dashed"
          borderColor={emptyBorderColor}
          rounded="lg"
          bg={emptyBg}
          mb="2%"
        >
          <Icon as={FaBookOpen} boxSize={12} color="gray.400" mb={4} />
          <Text fontSize="lg" color="gray.500">
            Your Favourites List is Empty!
          </Text>

          <Button
            as={NextLink}
            href="/"
            mt="1%"
            size="md"
            shadow="lg"
            colorScheme={"purple"}
          >
            {" "}
            Explore Books{" "}
          </Button>
        </Flex>
      )}

      <Box position="relative" w="full">
        <Flex
          align={"flex-end"}
          gap="6"
          overflowX={"auto"}
          pb={0}
          css={{
            "&::-webkit-scrollbar": { display: "none" },
          }}
          px={4}
          zIndex={2}
          position={"relative"}
        >
          {favourites.length !== 0 &&
            favourites.map((book, index) => {
              const rawId = typeof book?.id === "string" ? book.id.trim() : "";
              const detailHref =
                rawId &&
                !["undefined", "null", "nan"].includes(rawId.toLowerCase())
                  ? `/books/details/${encodeURIComponent(rawId)}`
                  : null;
              return (
              <VStack
                key={book.id || index}
                spacing={0}
                as={detailHref ? NextLink : undefined}
                href={detailHref || undefined}
                cursor={detailHref ? "pointer" : "default"}
                transition="transform 0.2s"
                _hover={{ transform: "translateY(-8px) scale(1.02)" }}
              >
                <Image
                  src={
                    book.volumeInfo?.imageLinks?.thumbnail?.replace(
                      "http:",
                      "https:"
                    ) || "/default-book.svg"
                  }
                  fallbackSrc="/default-book.svg"
                  alt={book.volumeInfo?.title || "Book Cover"}
                  w="160px"
                  h="240px"
                  maxW="140px"
                  objectFit="cover"
                  shadow="xl"
                  rounded="md"
                  borderLeftRadius="md"
                  borderRightRadius="xs"
                  border="1px solid"
                  borderColor={"gray.200"}
                  boxShadow={`
      inset 10px 0px 15px -8px rgba(0,0,0,0.4), 
      4px 4px 0px rgba(0,0,0,0.2),
      8px 8px 15px rgba(0,0,0,0.3)
    `}
                  transition="all 0.3s ease"
                />
              </VStack>
              );
            })}
        </Flex>

        <Box
          w="full"
          h="16px"
          mt="-2px"
          bgGradient={`linear(to-b, ${woodLight}, #c89666)`}
          position="relative"
          zIndex={1}
          _after={{
            content: '""',
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            height: "12px",
            bg: woodDark,
            borderBottomRadius: "md",
            boxShadow: `0px 15px 20px -5px ${shadowColor}`,
          }}
        />
      </Box>
    </Box>
  );
};

export default FavouriteBoxList;
